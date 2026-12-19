import json
import secrets
from datetime import timedelta
from django.conf import settings
from django.utils import timezone
from rest_framework.decorators import api_view, parser_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from apps.core.auth import get_authenticated_user, hash_password, verify_password
from apps.core.exceptions import ApiError
from apps.core.responses import success_response
from apps.core.storage import CloudStorageService
from apps.users.models import CollabUser
from apps.users.services import (
    generate_unique_username,
    is_sms_configured,
    issue_and_send_otp,
    normalize_phone_number,
    send_password_reset_email,
    send_verification_email,
    sync_user_skills,
    user_to_dict,
)


def _normalize_email(raw: str | None) -> str:
    if not raw or not str(raw).strip():
        raise ApiError(400, "Email wajib diisi")
    email = str(raw).strip().lower()
    if "@" not in email or "." not in email.split("@", 1)[-1]:
        raise ApiError(400, "Format email tidak valid")
    return email


def _require_password(raw: str | None) -> str:
    if not raw or not str(raw).strip():
        raise ApiError(400, "Kata sandi wajib diisi")
    return str(raw).strip()


def _parse_keahlian(raw) -> list[str]:
    if raw is None:
        return []
    if isinstance(raw, list):
        return [str(x).strip() for x in raw if str(x).strip()]
    if isinstance(raw, str):
        text = raw.strip()
        if text.startswith("["):
            try:
                parsed = json.loads(text)
                if isinstance(parsed, list):
                    return [str(x).strip() for x in parsed if str(x).strip()]
            except Exception:
                pass
        return [x.strip() for x in text.split(",") if x.strip()]
    return []


def _resolve_identifier(raw_identifier: str | None) -> tuple[CollabUser | None, str, str]:
    """
    Resolve an email or phone number string to (user, detected_channel, normalized_identifier).
    """
    raw = (raw_identifier or "").strip()
    if not raw:
        raise ApiError(400, "Gmail atau nomor telepon wajib diisi")

    if "@" in raw:
        email = _normalize_email(raw)
        user = CollabUser.objects.filter(email__iexact=email).first()
        return user, "email", email

    phone = normalize_phone_number(raw)
    user = CollabUser.objects.filter(phone_number=phone).first()
    return user, "sms", phone


@api_view(["GET"])
def auth_config(request):
    return success_response(
        data={
            "googleClientId": settings.GOOGLE_CLIENT_ID or "",
            "emailSmtpConfigured": bool(settings.EMAIL_HOST),
            "smsConfigured": is_sms_configured(),
        },
        message="Auth config retrieved",
    )


@api_view(["POST"])
def register_user(request):
    """
    [UC #2 Register | POST /api/v1/users/register]
    Alur Utama:
    1. Normalisasi email dan/atau nomor telepon (minimal satu wajib).
    2. Validasi kata sandi (>= 6 karakter jika tidak requireOtp).
    3. Cek duplikasi email, nomor telepon, dan username (409 Conflict).
    4. Buat/perbarui record CollabUser dan sinkronisasi skill (sync_user_skills).
    5. Jalur A (requireOtp=True atau daftar via HP): kirim OTP via issue_and_send_otp().
       Jalur B (default email+password): kirim tautan aktivasi via send_verification_email()
       dan kembalikan data user beserta JWT.
    """
    body = request.data or {}
    contact_raw = (body.get("contact") or "").strip()
    email_raw = (body.get("email") or "").strip()
    phone_raw = (body.get("phoneNumber") or body.get("phone") or "").strip()

    if contact_raw and not email_raw and not phone_raw:
        if "@" in contact_raw:
            email_raw = contact_raw
        else:
            phone_raw = contact_raw

    email = _normalize_email(email_raw) if email_raw else None
    phone_number = normalize_phone_number(phone_raw) if phone_raw else None

    if not email and not phone_number:
        raise ApiError(400, "Gmail atau nomor telepon wajib diisi")

    require_otp = bool(body.get("requireOtp")) or (phone_number is not None and email is None)
    raw_password = (body.get("password") or "").strip()
    if not require_otp:
        raw_password = _require_password(raw_password)
    if raw_password and len(raw_password) < 6:
        raise ApiError(400, "Kata sandi minimal 6 karakter")

    existing = None
    if email:
        existing = CollabUser.objects.filter(email__iexact=email).first()
        if existing and (existing.is_verified or not require_otp):
            raise ApiError(409, "Email sudah terdaftar")
    if phone_number:
        existing_phone = CollabUser.objects.filter(phone_number=phone_number).first()
        if existing_phone and (existing_phone.is_verified or not require_otp):
            raise ApiError(409, "Nomor telepon sudah terdaftar")
        if existing is None:
            existing = existing_phone

    nama_lengkap = (body.get("namaLengkap") or body.get("username") or "").strip()
    if not nama_lengkap:
        nama_lengkap = (email.split("@")[0] if email else f"User {phone_number[-4:]}")

    req_username = (body.get("username") or "").strip()
    if req_username:
        qs_uname = CollabUser.objects.filter(username__iexact=req_username)
        if existing:
            qs_uname = qs_uname.exclude(id_pengguna=existing.id_pengguna)
        if qs_uname.exists():
            raise ApiError(409, "Username sudah digunakan")
        username = req_username
    else:
        username = existing.username if existing else generate_unique_username(nama_lengkap, email or phone_number or "")

    requested_channel = (body.get("otpChannel") or body.get("channel") or "").strip().lower()
    if requested_channel in ("email", "sms"):
        otp_channel = requested_channel
    else:
        otp_channel = "email" if email else "sms"

    if otp_channel == "email" and not email:
        otp_channel = "sms"
    if otp_channel == "sms" and not phone_number:
        otp_channel = "email"

    if existing and not existing.is_verified and require_otp:
        user = existing
        user.nama_lengkap = nama_lengkap
        if email:
            user.email = email
        if phone_number:
            user.phone_number = phone_number
        if raw_password:
            user.password = hash_password(raw_password)
        user.save()
    else:
        auto_verify = settings.AUTO_VERIFY_EMAIL and not require_otp
        user = CollabUser.objects.create(
            nama_lengkap=nama_lengkap,
            username=username,
            email=email,
            phone_number=phone_number,
            password=hash_password(raw_password) if raw_password else None,
            provider="manual" if raw_password else "otp",
            is_verified=auto_verify,
            institusi=(body.get("institusi") or "").strip() or None,
            posisi_saat_ini=(body.get("posisiSaatIni") or "").strip() or None,
            bio=(body.get("bio") or "").strip() or None,
            lokasi=(body.get("lokasi") or "").strip() or None,
            whatsapp=(body.get("whatsapp") or phone_number or "").strip() or None,
        )

    skills = _parse_keahlian(body.get("keahlian"))
    if skills:
        sync_user_skills(user, skills)

    if require_otp:
        otp_payload = issue_and_send_otp(user, otp_channel, purpose="register")
        return success_response(
            data=otp_payload,
            message=f"Kode OTP verifikasi telah dikirim ke {otp_payload['targetMasked']}.",
            status_code=200,
        )

    preview_url = None
    if not user.is_verified:
        preview_url = send_verification_email(user)

    payload = user_to_dict(user, request, include_token=True)
    if preview_url and not settings.EMAIL_HOST:
        payload["verificationPreviewUrl"] = preview_url
        payload["verificationToken"] = user.email_verification_token

    return success_response(
        data=payload,
        message="Registrasi berhasil. Silakan periksa email Anda untuk verifikasi.",
        status_code=200,
    )


@api_view(["POST"])
def verify_email(request):
    """
    [UC #2 Register - Verifikasi Tautan Email | POST /api/v1/users/verify-email]
    Mencocokkan email_verification_token, mengaktifkan akun (is_verified=True),
    menghapus token, dan mengembalikan data pengguna beserta JWT.
    """
    body = request.data or {}
    token = (body.get("token") or request.query_params.get("token") or "").strip()
    if not token:
        raise ApiError(400, "Token verifikasi wajib diisi")

    user = CollabUser.objects.filter(email_verification_token=token).first()
    if not user:
        raise ApiError(400, "Token verifikasi tidak valid atau sudah kadaluarsa")

    user.is_verified = True
    user.email_verification_token = None
    user.save(update_fields=["is_verified", "email_verification_token"])

    return success_response(
        data=user_to_dict(user, request, include_token=True),
        message="Akun berhasil diverifikasi. Selamat datang di Collab-in!",
    )


@api_view(["POST"])
def resend_verification(request):
    email = _normalize_email((request.data or {}).get("email"))
    user = CollabUser.objects.filter(email__iexact=email).first()
    if not user:
        raise ApiError(404, "Tidak dapat menemukan Akun Anda")
    if user.is_verified:
        return success_response(data={"isVerified": True}, message="Akun sudah terverifikasi")

    preview_url = send_verification_email(user)
    data = {"email": user.email}
    if not settings.EMAIL_HOST:
        data["verificationPreviewUrl"] = preview_url
        data["verificationToken"] = user.email_verification_token
    return success_response(data=data, message="Email verifikasi telah dikirim ulang")


@api_view(["POST"])
def send_otp(request):
    """
    [UC #1 Login & UC #2 Register | POST /api/v1/users/otp/send]
    Mengirim ulang kode OTP 6 digit ke email (SMTP) atau SMS (Twilio/Webhook)
    untuk akun yang sudah terdaftar.
    """
    body = request.data or {}
    raw_identifier = body.get("identifier") or body.get("contact") or body.get("email") or body.get("phoneNumber")
    user, detected_channel, _ = _resolve_identifier(raw_identifier)
    if not user:
        raise ApiError(404, "Tidak dapat menemukan Akun Anda")

    requested_channel = (body.get("channel") or body.get("otpChannel") or "").strip().lower()
    channel = requested_channel if requested_channel in ("email", "sms") else detected_channel
    if channel == "email" and not user.email:
        channel = "sms"
    if channel == "sms" and not user.phone_number:
        channel = "email"

    purpose = (body.get("purpose") or "login").strip().lower()
    if purpose not in ("login", "register"):
        purpose = "login"

    otp_payload = issue_and_send_otp(user, channel, purpose=purpose)
    return success_response(
        data=otp_payload,
        message=f"Kode OTP telah dikirim ke {otp_payload['targetMasked']}.",
    )


@api_view(["POST"])
def verify_otp(request):
    """
    [UC #1 Login & UC #2 Register | POST /api/v1/users/verify-otp]
    Memvalidasi kode OTP dan waktu kadaluarsa menggunakan secrets.compare_digest.
    Jika valid, aktifkan akun (is_verified=True), bersihkan kolom OTP, dan terbitkan JWT.
    """
    body = request.data or {}
    raw_identifier = body.get("identifier") or body.get("contact") or body.get("email") or body.get("phoneNumber")
    otp = str(body.get("otp") or body.get("code") or "").strip()

    if not otp:
        raise ApiError(400, "Kode OTP wajib diisi")

    user, _, _ = _resolve_identifier(raw_identifier)
    if not user:
        raise ApiError(404, "Tidak dapat menemukan Akun Anda")

    if not user.otp_code or not user.otp_expires_at:
        raise ApiError(400, "Belum ada kode OTP aktif. Silakan kirim ulang kode OTP.")

    if user.otp_expires_at < timezone.now():
        raise ApiError(400, "Kode OTP sudah kadaluarsa. Silakan minta kode baru.")

    if not secrets.compare_digest(str(user.otp_code), otp):
        raise ApiError(400, "Kode OTP tidak sesuai. Silakan periksa kembali.")

    user.is_verified = True
    user.otp_code = None
    user.otp_channel = None
    user.otp_purpose = None
    user.otp_expires_at = None
    user.save(update_fields=["is_verified", "otp_code", "otp_channel", "otp_purpose", "otp_expires_at"])

    return success_response(
        data=user_to_dict(user, request, include_token=True),
        message="Verifikasi OTP berhasil! Selamat datang di Collab-in.",
    )


@api_view(["POST"])
def login_user(request):
    """
    [UC #1 Login | POST /api/v1/users/login]
    Alur Utama:
    1. Cari user berdasarkan email atau nomor telepon (_resolve_identifier).
    2. Validasi kata sandi (verify_password); upgrade bcrypt legacy ke PBKDF2 otomatis.
    3. Jika requireOtp=True (dan bukan akun demo @collabin.dev): kirim OTP dan tahan JWT.
    4. Cek status verifikasi akun jika SMTP aktif & AUTO_VERIFY_EMAIL=False.
    5. Terbitkan token JWT HS256 (user_to_dict dengan include_token=True).
    """
    body = request.data or {}
    raw_identifier = body.get("identifier") or body.get("contact") or body.get("email") or body.get("phoneNumber")
    user, detected_channel, _ = _resolve_identifier(raw_identifier)
    raw_password = _require_password(body.get("password"))

    if not user:
        raise ApiError(401, "Tidak dapat menemukan Akun Anda")

    if not user.password:
        raise ApiError(
            401,
            "Akun ini masuk melalui Google atau OTP tanpa kata sandi. Gunakan tombol Google atau Masuk via OTP.",
        )

    if not verify_password(raw_password, user.password):
        raise ApiError(401, "Kata sandi salah. Coba lagi atau reset kata sandi")

    # Upgrade legacy bcrypt hash to Django's PBKDF2 seamlessly
    if user.password.startswith(("$2a$", "$2b$", "$2y$")):
        user.password = hash_password(raw_password)
        user.save(update_fields=["password"])

    is_demo_account = bool(user.email and user.email.lower().endswith("@collabin.dev"))
    require_otp = bool(body.get("requireOtp")) and not is_demo_account
    if require_otp:
        requested_channel = (body.get("otpChannel") or body.get("channel") or "").strip().lower()
        channel = requested_channel if requested_channel in ("email", "sms") else detected_channel
        if channel == "email" and not user.email:
            channel = "sms"
        if channel == "sms" and not user.phone_number:
            channel = "email"
        otp_payload = issue_and_send_otp(user, channel, purpose="login")
        return success_response(
            data=otp_payload,
            message=f"Kode OTP verifikasi login dikirim ke {otp_payload['targetMasked']}.",
        )

    if not user.is_verified and settings.EMAIL_HOST and not settings.AUTO_VERIFY_EMAIL:
        raise ApiError(403, "Akun belum diverifikasi. Silakan selesaikan verifikasi OTP terlebih dahulu.")

    return success_response(
        data=user_to_dict(user, request, include_token=True),
        message="Login successful",
    )


@api_view(["POST"])
def login_google(request):
    """
    [UC #1 Login - Google OAuth 2.0 | POST /api/v1/users/login/google]
    Memverifikasi Google ID token menggunakan google-auth, membuat akun baru
    (provider='google') jika belum ada atau menautkan akun lama (provider='both'),
    lalu mengembalikan JWT.
    """
    body = request.data or {}
    id_token_str = (body.get("idToken") or body.get("credential") or "").strip()
    if not id_token_str:
        raise ApiError(400, "Google ID token wajib diisi")

    if not settings.GOOGLE_CLIENT_ID:
        raise ApiError(500, "GOOGLE_CLIENT_ID belum dikonfigurasi pada server")

    try:
        from google.oauth2 import id_token as google_id_token
        from google.auth.transport import requests as google_requests

        idinfo = google_id_token.verify_oauth2_token(
            id_token_str,
            google_requests.Request(),
            settings.GOOGLE_CLIENT_ID,
        )
    except Exception as exc:
        raise ApiError(401, f"Google token tidak valid: {exc}")

    email = (idinfo.get("email") or "").strip().lower()
    if not email or not idinfo.get("email_verified", False):
        raise ApiError(401, "Email Google tidak terverifikasi")

    name = (idinfo.get("name") or email.split("@")[0]).strip()
    picture = (idinfo.get("picture") or "").strip() or None

    user = CollabUser.objects.filter(email__iexact=email).first()
    if not user:
        user = CollabUser.objects.create(
            nama_lengkap=name,
            username=generate_unique_username(name, email),
            email=email,
            password=None,
            provider="google",
            is_verified=True,
            profile_picture=picture,
        )
    else:
        changed = []
        if not user.is_verified:
            user.is_verified = True
            changed.append("is_verified")
        if user.provider in ("manual", "otp"):
            user.provider = "both"
            changed.append("provider")
        if picture and not user.profile_picture:
            user.profile_picture = picture
            changed.append("profile_picture")
        if changed:
            user.save(update_fields=changed)

    return success_response(
        data=user_to_dict(user, request, include_token=True),
        message="Google login successful",
    )


@api_view(["POST"])
def forgot_password(request):
    """
    [UC #1 Login - Lupa Password | POST /api/v1/users/forgot-password]
    Membuat password_reset_token (berlaku 30 menit) dan mengirim tautan reset ke email.
    """
    email = _normalize_email((request.data or {}).get("email"))
    user = CollabUser.objects.filter(email__iexact=email).first()
    if not user:
        raise ApiError(404, "Tidak dapat menemukan Akun Anda")

    token = secrets.token_urlsafe(32)
    user.password_reset_token = token
    user.password_reset_expires_at = timezone.now() + timedelta(minutes=30)
    user.save(update_fields=["password_reset_token", "password_reset_expires_at"])

    preview_url = send_password_reset_email(user, token)
    data = {"email": user.email}
    if not settings.EMAIL_HOST:
        data["resetPreviewUrl"] = preview_url
        data["resetToken"] = token

    return success_response(
        data=data,
        message="Instruksi reset kata sandi telah dikirim ke email Anda.",
    )


@api_view(["POST"])
def reset_password(request):
    """
    [UC #1 Login - Reset Password | POST /api/v1/users/reset-password]
    Memvalidasi token reset dan masa berlakunya, menyimpan hash password baru,
    dan membersihkan token reset.
    """
    body = request.data or {}
    token = (body.get("token") or "").strip()
    new_password = _require_password(body.get("newPassword") or body.get("password"))
    if len(new_password) < 6:
        raise ApiError(400, "Kata sandi baru minimal 6 karakter")

    if not token:
        raise ApiError(400, "Token reset password wajib diisi")

    user = CollabUser.objects.filter(password_reset_token=token).first()
    if not user or not user.password_reset_expires_at or user.password_reset_expires_at < timezone.now():
        raise ApiError(400, "Token reset kata sandi tidak valid atau sudah kadaluarsa")

    user.password = hash_password(new_password)
    user.password_reset_token = None
    user.password_reset_expires_at = None
    if user.provider == "google":
        user.provider = "both"
    user.save(update_fields=["password", "password_reset_token", "password_reset_expires_at", "provider"])

    return success_response(data=None, message="Kata sandi berhasil diatur ulang. Silakan login.")


@api_view(["POST"])
def change_password(request):
    """
    [UC #3 Mengelola Profil - Ubah Password | POST /api/v1/users/change-password]
    Memverifikasi password lama (untuk akun manual/both) lalu memperbarui hash password baru.
    """
    user = get_authenticated_user(request)
    body = request.data or {}
    old_password = (body.get("oldPassword") or "").strip()
    new_password = _require_password(body.get("newPassword"))

    if len(new_password) < 6:
        raise ApiError(400, "Kata sandi baru minimal 6 karakter")

    if user.password and user.provider in ("manual", "both"):
        if not old_password:
            raise ApiError(400, "Password lama wajib diisi")
        if not verify_password(old_password, user.password):
            raise ApiError(400, "Password lama tidak sesuai")

    user.password = hash_password(new_password)
    if user.provider == "google":
        user.provider = "both"
    user.save(update_fields=["password", "provider"])
    return success_response(data=None, message="Kata sandi berhasil diperbarui")


@api_view(["GET"])
def get_current_user(request):
    """
    [UC #3 Mengelola Profil | GET /api/v1/users/current atau /api/v1/profile]
    Mengambil data profil lengkap milik pengguna yang sedang login berdasarkan JWT.
    """
    user = get_authenticated_user(request)
    return success_response(data=user_to_dict(user, request), message="Get user successful")


@api_view(["GET"])
def get_user_by_id(request, user_id: int):
    """
    [UC #3 Mengelola Profil - Lihat Profil Pengguna Lain | GET /api/v1/users/<user_id>]
    Mengambil profil publik pengguna berdasarkan user_id (404 jika tidak ditemukan).
    """
    get_authenticated_user(request)
    user = CollabUser.objects.filter(id_pengguna=user_id).first()
    if not user:
        raise ApiError(404, "Pengguna tidak ditemukan.")
    return success_response(data=user_to_dict(user, request), message="Get user successful")


@api_view(["PATCH", "PUT"])
@parser_classes([JSONParser, MultiPartParser, FormParser])
def update_current_user(request):
    """
    [UC #3 Mengelola Profil - Edit Profil | PATCH/PUT /api/v1/update/users/current]
    Alur Utama:
    1. Validasi JWT dan parse payload JSON/multipart.
    2. Validasi minimal satu field diubah dan cek keunikan username, email, phoneNumber.
    3. Jika ada file foto profil: unggah ke CloudStorageService (Cloudinary / lokal).
    4. Perbarui data CollabUser dan sinkronisasi skill (sync_user_skills).
    5. Kembalikan profil terbaru beserta JWT baru.
    """
    user = get_authenticated_user(request)

    data = {}
    if isinstance(request.data, dict):
        data = dict(request.data)

    raw_data_json = request.data.get("data") if hasattr(request.data, "get") else None
    if isinstance(raw_data_json, str) and raw_data_json.strip():
        try:
            parsed = json.loads(raw_data_json)
            if isinstance(parsed, dict):
                data.update(parsed)
        except Exception as exc:
            raise ApiError(400, f"Invalid JSON payload: {exc}")

    profile_file = request.FILES.get("profilePicture") or request.FILES.get("profilePictureFile")

    updatable_keys = [
        "namaLengkap", "username", "email", "phoneNumber", "password", "profilePicture",
        "institusi", "posisiSaatIni", "bio", "keahlian", "lokasi",
        "whatsapp", "instagram", "facebook", "linkedin", "github", "website", "timezone",
    ]
    if not profile_file and not any(k in data and data.get(k) is not None for k in updatable_keys):
        raise ApiError(400, "Harap lengkapi data anda")

    if "namaLengkap" in data and data["namaLengkap"] is not None:
        val = str(data["namaLengkap"]).strip()
        if not val:
            raise ApiError(400, "Nama lengkap wajib diisi")
        user.nama_lengkap = val

    if "username" in data and data["username"] is not None:
        uname = str(data["username"]).strip()
        if uname:
            if CollabUser.objects.filter(username__iexact=uname).exclude(id_pengguna=user.id_pengguna).exists():
                raise ApiError(409, "Username sudah digunakan")
            user.username = uname

    if "email" in data and data["email"] is not None:
        raw_email = str(data["email"]).strip().lower()
        if raw_email:
            email = _normalize_email(raw_email)
            current_email = (user.email or "").lower()
            if email != current_email and CollabUser.objects.filter(email__iexact=email).exists():
                raise ApiError(409, "Email sudah terdaftar")
            user.email = email

    if "phoneNumber" in data and data["phoneNumber"] is not None:
        raw_phone = str(data["phoneNumber"]).strip()
        if raw_phone:
            phone = normalize_phone_number(raw_phone)
            if phone != (user.phone_number or "") and CollabUser.objects.filter(phone_number=phone).exists():
                raise ApiError(409, "Nomor telepon sudah terdaftar")
            user.phone_number = phone
        else:
            if user.email:
                user.phone_number = None

    if "password" in data and data["password"]:
        pw = str(data["password"]).strip()
        if len(pw) < 6:
            raise ApiError(400, "Kata sandi minimal 6 karakter")
        user.password = hash_password(pw)
        if user.provider == "google":
            user.provider = "both"

    if profile_file is not None:
        user.profile_picture = CloudStorageService.upload_file(profile_file, folder="profile", request=request)
    elif "profilePicture" in data and isinstance(data["profilePicture"], str):
        user.profile_picture = data["profilePicture"].strip() or user.profile_picture

    simple_fields = {
        "institusi": "institusi",
        "posisiSaatIni": "posisi_saat_ini",
        "bio": "bio",
        "lokasi": "lokasi",
        "whatsapp": "whatsapp",
        "instagram": "instagram",
        "facebook": "facebook",
        "linkedin": "linkedin",
        "github": "github",
        "website": "website",
        "timezone": "timezone",
    }
    for req_key, model_attr in simple_fields.items():
        if req_key in data and data[req_key] is not None:
            setattr(user, model_attr, str(data[req_key]).strip() or None)

    user.save()

    if "keahlian" in data and data["keahlian"] is not None:
        skills = _parse_keahlian(data["keahlian"])
        sync_user_skills(user, skills)

    return success_response(
        data=user_to_dict(user, request, include_token=True),
        message="Profil berhasil diperbarui.",
    )


@api_view(["DELETE"])
def delete_current_user(request):
    user = get_authenticated_user(request)
    user.delete()
    return success_response(data={"message": "User deleted successfully"}, message="Delete user successful")
