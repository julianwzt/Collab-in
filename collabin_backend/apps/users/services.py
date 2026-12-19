import re
import secrets
from datetime import timedelta
from typing import Optional
import requests
from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from apps.core.auth import generate_token
from apps.core.exceptions import ApiError
from apps.core.storage import normalize_media_url
from apps.core.timezone_utils import format_datetime, get_user_timezone
from apps.users.models import CollabUser, Skill, UserSkill


def normalize_phone_number(raw: str | None) -> str:
    if not raw or not str(raw).strip():
        raise ApiError(400, "Nomor telepon wajib diisi")
    cleaned = re.sub(r"[\s\-().]", "", str(raw).strip())
    if cleaned.startswith("00"):
        cleaned = "+" + cleaned[2:]
    if cleaned.startswith("0"):
        cleaned = "+62" + cleaned[1:]
    elif cleaned.startswith("62") and not cleaned.startswith("+"):
        cleaned = "+" + cleaned
    elif not cleaned.startswith("+"):
        cleaned = "+" + cleaned

    digits = cleaned[1:]
    if not digits.isdigit() or len(digits) < 9 or len(digits) > 15:
        raise ApiError(400, "Format nomor telepon tidak valid (contoh: 081234567890 atau +6281234567890)")
    return cleaned


def mask_contact(channel: str, target: str) -> str:
    if not target:
        return ""
    if channel == "email" and "@" in target:
        local, domain = target.split("@", 1)
        prefix = local[:2] if len(local) >= 2 else local[:1]
        return f"{prefix}***@{domain}"
    if len(target) > 6:
        return f"{target[:5]}****{target[-3:]}"
    return target


def generate_unique_username(nama_lengkap: str, contact: str = "", exclude_user_id: Optional[int] = None) -> str:
    fallback = contact.split("@")[0] if "@" in contact else re.sub(r"[^a-zA-Z0-9]", "", contact)
    base_raw = (nama_lengkap or fallback or "user").lower()
    base = re.sub(r"[^a-z0-9_]", "", base_raw.replace(" ", "_"))[:24] or "user"
    candidate = base
    counter = 1
    qs = CollabUser.objects.all()
    if exclude_user_id is not None:
        qs = qs.exclude(id_pengguna=exclude_user_id)
    while qs.filter(username__iexact=candidate).exists():
        candidate = f"{base[:20]}_{counter}"
        counter += 1
    return candidate


def sync_user_skills(user: CollabUser, skills_list: list[str]):
    """
    [UC #2 Register & UC #3 Mengelola Profil] Menormalkan daftar skill pengguna,
    menyimpannya ke kolom keahlian (CollabUser) dan menyinkronkan relasi many-to-many
    pada tabel skills (Skill) serta user_skills (UserSkill).
    """
    cleaned = []
    seen = set()
    for raw in skills_list:
        name = str(raw).strip()
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())
        cleaned.append(name)

    user.keahlian = ",".join(cleaned) if cleaned else None
    user.save(update_fields=["keahlian"])

    UserSkill.objects.filter(user=user).delete()
    for name in cleaned:
        skill, _ = Skill.objects.get_or_create(skill_name=name)
        UserSkill.objects.get_or_create(user=user, skill=skill)


def is_sms_configured() -> bool:
    twilio_ok = bool(settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN and settings.TWILIO_FROM_NUMBER)
    webhook_ok = bool(settings.SMS_WEBHOOK_URL)
    return twilio_ok or webhook_ok


def issue_and_send_otp(user: CollabUser, channel: str, purpose: str = "login") -> dict:
    """
    [UC #1 Login & UC #2 Register] Membuat kode OTP 6 digit dengan masa berlaku
    OTP_EXPIRY_MINUTES, menyimpannya ke tabel users (CollabUser), lalu mengirim
    melalui Gmail SMTP (channel='email') atau Twilio/SMS Webhook (channel='sms').
    Jika SMTP/SMS belum dikonfigurasi pada mode dev, mengembalikan otpPreview.
    """
    channel = (channel or "email").lower().strip()
    if channel not in ("email", "sms"):
        raise ApiError(400, "Channel OTP harus 'email' atau 'sms'")

    if channel == "email" and not user.email:
        raise ApiError(400, "Akun ini belum memiliki alamat Gmail/email untuk pengiriman OTP")
    if channel == "sms" and not user.phone_number:
        raise ApiError(400, "Akun ini belum memiliki nomor telepon untuk pengiriman OTP SMS")

    code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = timezone.now() + timedelta(minutes=settings.OTP_EXPIRY_MINUTES)

    user.otp_code = code
    user.otp_channel = channel
    user.otp_purpose = purpose
    user.otp_expires_at = expires_at
    user.save(update_fields=["otp_code", "otp_channel", "otp_purpose", "otp_expires_at"])

    target = user.email if channel == "email" else user.phone_number
    delivered_via = "preview"

    if channel == "email":
        action_label = "pendaftaran akun" if purpose == "register" else "masuk ke akun"
        subject = f"Kode OTP Collab-in: {code}"
        body = (
            f"Halo {user.nama_lengkap},\n\n"
            f"Gunakan kode OTP berikut untuk verifikasi {action_label} Collab-in:\n\n"
            f"    {code}\n\n"
            f"Kode ini berlaku selama {settings.OTP_EXPIRY_MINUTES} menit. Jangan bagikan kode ini kepada siapa pun.\n\n"
            f"Salam,\nTim Collab-in"
        )
        if settings.EMAIL_HOST:
            try:
                send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=False)
                delivered_via = "smtp"
            except Exception as exc:
                raise ApiError(502, f"Gagal mengirim OTP melalui Gmail SMTP: {exc}")
        else:
            try:
                send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=True)
            except Exception:
                pass
            print(f"[DEV EMAIL OTP] To {user.email}: {code}")
    else:
        sms_text = f"Kode OTP Collab-in Anda: {code}. Berlaku {settings.OTP_EXPIRY_MINUTES} menit. Jangan bagikan kode ini."
        if settings.TWILIO_ACCOUNT_SID and settings.TWILIO_AUTH_TOKEN and settings.TWILIO_FROM_NUMBER:
            try:
                resp = requests.post(
                    f"https://api.twilio.com/2010-04-01/Accounts/{settings.TWILIO_ACCOUNT_SID}/Messages.json",
                    auth=(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN),
                    data={
                        "From": settings.TWILIO_FROM_NUMBER,
                        "To": user.phone_number,
                        "Body": sms_text,
                    },
                    timeout=15,
                )
            except requests.RequestException as exc:
                raise ApiError(502, f"Gagal menghubungi layanan Twilio SMS: {exc}")
            if resp.status_code >= 400:
                raise ApiError(502, f"Gagal mengirim SMS OTP melalui Twilio: {resp.text}")
            delivered_via = "sms"
        elif settings.SMS_WEBHOOK_URL:
            headers = {"Content-Type": "application/json"}
            if settings.SMS_API_TOKEN:
                headers["Authorization"] = settings.SMS_API_TOKEN

            is_fonnte = "fonnte.com" in settings.SMS_WEBHOOK_URL.lower()
            target_phone = user.phone_number.lstrip("+") if is_fonnte else user.phone_number
            payload = {
                "target": target_phone,
                "phone": target_phone,
                "message": sms_text,
                "otp": code,
            }
            if is_fonnte:
                payload["countryCode"] = "0"

            try:
                resp = requests.post(
                    settings.SMS_WEBHOOK_URL,
                    headers=headers,
                    json=payload,
                    timeout=15,
                )
            except requests.RequestException as exc:
                raise ApiError(502, f"Gagal menghubungi gateway OTP: {exc}")
            if resp.status_code >= 400:
                raise ApiError(502, f"Gagal mengirim OTP melalui gateway: {resp.text}")
            try:
                resp_json = resp.json()
            except ValueError:
                resp_json = None
            if isinstance(resp_json, dict) and resp_json.get("status") is False:
                reason = resp_json.get("reason") or resp.text
                raise ApiError(502, f"Gateway menolak pengiriman OTP: {reason}")
            delivered_via = "sms"
        else:
            print(f"[DEV SMS OTP] To {user.phone_number}: {code}")

    result = {
        "requiresOtp": True,
        "channel": channel,
        "purpose": purpose,
        "identifier": target,
        "targetMasked": mask_contact(channel, target or ""),
        "expiresInMinutes": settings.OTP_EXPIRY_MINUTES,
        "deliveredVia": delivered_via,
    }
    if delivered_via == "preview" and settings.OTP_DEV_PREVIEW:
        result["otpPreview"] = code
    return result


def send_verification_email(user: CollabUser) -> str:
    """
    [UC #2 Register] Membuat token verifikasi email acak, menyimpannya ke
    CollabUser.email_verification_token, dan mengirim tautan aktivasi ke email pengguna.
    """
    if not user.email:
        return ""
    token = secrets.token_urlsafe(32)
    user.email_verification_token = token
    user.save(update_fields=["email_verification_token"])

    verify_url = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    subject = "Verifikasi Akun Collab-in"
    body = (
        f"Halo {user.nama_lengkap},\n\n"
        f"Terima kasih telah mendaftar di Collab-in. Klik tautan berikut untuk mengaktifkan akun Anda:\n"
        f"{verify_url}\n\n"
        f"Jika Anda tidak merasa mendaftar, abaikan email ini."
    )
    try:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=True)
    except Exception:
        pass
    return verify_url


def send_password_reset_email(user: CollabUser, token: str) -> str:
    """
    [UC #1 Login - Alternative Flow Lupa Password] Mengirim tautan reset kata sandi
    (berlaku 30 menit) ke email pengguna menggunakan SMTP/console email backend.
    """
    if not user.email:
        return ""
    reset_url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
    subject = "Reset Kata Sandi Collab-in"
    body = (
        f"Halo {user.nama_lengkap},\n\n"
        f"Kami menerima permintaan untuk mengatur ulang kata sandi akun Collab-in Anda.\n"
        f"Klik tautan berikut (berlaku 30 menit):\n{reset_url}\n\n"
        f"Jika Anda tidak meminta reset kata sandi, abaikan email ini."
    )
    try:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [user.email], fail_silently=True)
    except Exception:
        pass
    return reset_url


def user_to_dict(user: CollabUser, request=None, include_token: bool = False) -> dict:
    tz_name = get_user_timezone(user)
    data = {
        "userId": user.id_pengguna,
        "idPengguna": user.id_pengguna,
        "namaLengkap": user.nama_lengkap,
        "username": user.username or "",
        "email": user.email or "",
        "phoneNumber": user.phone_number or "",
        "profilePicture": normalize_media_url(user.profile_picture, request),
        "institusi": user.institusi or "",
        "posisiSaatIni": user.posisi_saat_ini or "",
        "bio": user.bio or "",
        "keahlian": user.get_skills_list(),
        "lokasi": user.lokasi or "",
        "whatsapp": user.whatsapp or "",
        "instagram": user.instagram or "",
        "facebook": user.facebook or "",
        "linkedin": user.linkedin or "",
        "github": user.github or "",
        "website": user.website or "",
        "timezone": user.timezone or "Asia/Jakarta",
        "isVerified": bool(user.is_verified),
        "provider": user.provider or "manual",
        "createdAt": format_datetime(user.created_at, tz_name),
    }
    if include_token:
        token, expired_at = generate_token(user.id_pengguna)
        data["token"] = token
        data["expiredAt"] = expired_at
    return data
