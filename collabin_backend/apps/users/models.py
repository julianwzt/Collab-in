from django.db import models
from django.utils import timezone as dj_timezone


class Skill(models.Model):
    skill_id = models.AutoField(primary_key=True)
    skill_name = models.CharField(max_length=120, unique=True)
    category = models.CharField(max_length=120, blank=True, default="General")
    level = models.CharField(max_length=60, blank=True, default="Intermediate")

    class Meta:
        db_table = "skills"
        ordering = ["skill_name"]

    def __str__(self):
        return self.skill_name


class CollabUser(models.Model):
    id_pengguna = models.AutoField(primary_key=True)
    nama_lengkap = models.CharField(max_length=255)
    username = models.CharField(max_length=100, unique=True, null=True, blank=True)
    email = models.EmailField(max_length=255, unique=True, null=True, blank=True)
    phone_number = models.CharField(max_length=30, unique=True, null=True, blank=True)
    password = models.CharField(max_length=255, null=True, blank=True)
    provider = models.CharField(max_length=50, default="manual")
    is_verified = models.BooleanField(default=False)
    email_verification_token = models.CharField(max_length=255, null=True, blank=True)
    otp_code = models.CharField(max_length=12, null=True, blank=True)
    otp_channel = models.CharField(max_length=20, null=True, blank=True)
    otp_purpose = models.CharField(max_length=20, null=True, blank=True)
    otp_expires_at = models.DateTimeField(null=True, blank=True)
    password_reset_token = models.CharField(max_length=255, null=True, blank=True)
    password_reset_expires_at = models.DateTimeField(null=True, blank=True)
    profile_picture = models.TextField(null=True, blank=True)
    institusi = models.CharField(max_length=255, null=True, blank=True)
    posisi_saat_ini = models.CharField(max_length=255, null=True, blank=True)
    bio = models.TextField(null=True, blank=True)
    keahlian = models.TextField(null=True, blank=True)
    lokasi = models.CharField(max_length=255, null=True, blank=True)
    whatsapp = models.CharField(max_length=100, null=True, blank=True)
    instagram = models.CharField(max_length=255, null=True, blank=True)
    facebook = models.CharField(max_length=255, null=True, blank=True)
    linkedin = models.CharField(max_length=255, null=True, blank=True)
    github = models.CharField(max_length=255, null=True, blank=True)
    website = models.CharField(max_length=255, null=True, blank=True)
    timezone = models.CharField(max_length=100, default="Asia/Jakarta")
    created_at = models.DateTimeField(default=dj_timezone.now)

    class Meta:
        db_table = "users"

    def get_skills_list(self) -> list[str]:
        if not self.keahlian:
            return []
        return [s.strip() for s in self.keahlian.split(",") if s.strip()]

    def set_skills_list(self, skills: list[str] | None):
        if skills is None:
            return
        cleaned = [str(s).strip() for s in skills if str(s).strip()]
        self.keahlian = ",".join(cleaned) if cleaned else None

    def __str__(self):
        return f"{self.nama_lengkap} ({self.email or self.phone_number or self.username})"


class UserSkill(models.Model):
    user = models.ForeignKey(CollabUser, on_delete=models.CASCADE, related_name="user_skills", db_column="id_pengguna")
    skill = models.ForeignKey(Skill, on_delete=models.CASCADE, related_name="skill_users", db_column="skill_id")

    class Meta:
        db_table = "user_skills"
        unique_together = ("user", "skill")
