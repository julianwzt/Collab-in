import time
from typing import Optional, Tuple
import bcrypt
import jwt
from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password

from apps.core.exceptions import ApiError


TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days


def hash_password(raw_password: str) -> str:
    """Hash kata sandi menggunakan algoritma PBKDF2 bawaan Django (UC #1, UC #2)."""
    return make_password(raw_password)


def verify_password(raw_password: str, stored_password: Optional[str]) -> bool:
    """
    Verifikasi kecocokan kata sandi input terhadap hash di database (UC #1 Login).
    Mendukung hash PBKDF2 Django maupun hash bcrypt legacy hasil migrasi Spring Boot/MySQL.
    """
    if not stored_password:
        return False
    # Support legacy bcrypt hashes migrated from Spring Boot / MySQL
    if stored_password.startswith(("$2a$", "$2b$", "$2y$")):
        try:
            return bcrypt.checkpw(raw_password.encode("utf-8"), stored_password.encode("utf-8"))
        except Exception:
            return False
    return check_password(raw_password, stored_password)


def generate_token(user_id: int, ttl_seconds: int = TOKEN_TTL_SECONDS) -> Tuple[str, int]:
    """
    Membuat token JWT HS256 untuk sesi pengguna dengan masa berlaku 7 hari (UC #1, UC #2).
    Mengembalikan tuple (token_jwt, expired_at_ms).
    """
    now_sec = int(time.time())
    exp_sec = now_sec + ttl_seconds
    payload = {
        "sub": str(user_id),
        "userId": user_id,
        "iat": now_sec,
        "exp": exp_sec,
    }
    token = jwt.encode(payload, settings.APP_AUTH_TOKEN_SECRET, algorithm="HS256")
    if isinstance(token, bytes):
        token = token.decode("utf-8")
    return token, exp_sec * 1000  # expiredAt in ms (matching existing API spec)


def extract_bearer_token(request) -> str:
    """Mengambil token JWT dari header HTTP Authorization (format Bearer <token>)."""
    auth_header = request.headers.get("Authorization") or request.META.get("HTTP_AUTHORIZATION") or ""
    auth_header = auth_header.strip()
    if not auth_header:
        raise ApiError(401, "Missing Authorization header")

    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
    else:
        token = auth_header

    if (token.startswith('"') and token.endswith('"')) or (token.startswith("'") and token.endswith("'")):
        token = token[1:-1].strip()

    if not token:
        raise ApiError(401, "Missing token")
    return token


def decode_token(token: str) -> int:
    """Memvalidasi tanda tangan dan masa berlaku JWT lalu mengembalikan user_id (int)."""
    try:
        payload = jwt.decode(token, settings.APP_AUTH_TOKEN_SECRET, algorithms=["HS256"])
        user_id = payload.get("userId") or payload.get("sub")
        if user_id is None:
            raise ApiError(401, "Invalid token payload")
        return int(user_id)
    except jwt.ExpiredSignatureError:
        raise ApiError(401, "Token has expired")
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise ApiError(401, "Invalid token")


def get_authenticated_user(request, required: bool = True):
    """
    Dependency autentikasi lintas seluruh Sequence Diagram (UC #3 s.d. UC #14).
    Memeriksa header Authorization, mendekode JWT, dan mengambil objek CollabUser dari database.
    Jika required=False dan header kosong, mengembalikan None (untuk akses publik seperti Marketplace).
    """
    from apps.users.models import CollabUser

    auth_header = request.headers.get("Authorization") or request.META.get("HTTP_AUTHORIZATION") or ""
    if not auth_header.strip():
        if required:
            raise ApiError(401, "Missing Authorization header")
        return None

    token = extract_bearer_token(request)
    user_id = decode_token(token)
    user = CollabUser.objects.filter(id_pengguna=user_id).first()
    if not user:
        raise ApiError(401, "User not found or session invalid")
    return user
