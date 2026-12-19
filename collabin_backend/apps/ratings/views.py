from django.db.models import Avg
from rest_framework.decorators import api_view

from apps.activity_logs.services import log_activity
from apps.collaborations.models import Collaboration
from apps.core.auth import get_authenticated_user
from apps.core.exceptions import ApiError
from apps.core.responses import success_response
from apps.core.storage import normalize_media_url
from apps.core.timezone_utils import format_datetime, get_user_timezone
from apps.notifications.services import create_notification
from apps.projects.models import Project
from apps.ratings.models import ProjectRating
from apps.users.models import CollabUser


def _rating_to_dict(rating: ProjectRating, viewer=None, request=None) -> dict:
    tz_name = get_user_timezone(viewer)
    project = Project.objects.filter(project_id=rating.project_id).first()
    rated_user = CollabUser.objects.filter(id_pengguna=rating.rated_user_id).first()
    owner_user = CollabUser.objects.filter(id_pengguna=rating.owner_user_id).first()

    return {
        "ratingId": rating.rating_id,
        "projectId": rating.project_id,
        "projectTitle": project.title if project else "",
        "ratedUserId": rating.rated_user_id,
        "ratedUserName": rated_user.nama_lengkap if rated_user else "",
        "ratedUserProfilePicture": normalize_media_url(rated_user.profile_picture, request) if rated_user else None,
        "ownerUserId": rating.owner_user_id,
        "ownerName": owner_user.nama_lengkap if owner_user else "",
        "ownerProfilePicture": normalize_media_url(owner_user.profile_picture, request) if owner_user else None,
        "ratingValue": rating.rating_value,
        "review": rating.review or "",
        "createdAt": format_datetime(rating.created_at, tz_name),
        "updatedAt": format_datetime(rating.updated_at, tz_name),
    }


@api_view(["POST"])
def create_rating(request):
    """
    [UC #11 Rating & Review | POST /api/v1/ratings]
    Alur Utama:
    1. Validasi ratingValue (integer 1-5), keberadaan proyek, dan hak akses Project Owner.
    2. Validasi proyek berstatus COMPLETED/DONE dan bukan memberi rating ke diri sendiri.
    3. Validasi ratedUserId adalah kolaborator ACCEPTED dan belum pernah dirating pada proyek ini.
    4. Simpan ke tabel project_ratings (ProjectRating).
    5. Catat ActivityLog ('RATING_GIVEN') dan kirim Notification ('RATING_RECEIVED').
    Catatan: Rata-rata rating dihitung dinamis via Avg('rating_value') saat pembacaan.
    """
    owner = get_authenticated_user(request)
    body = request.data or {}

    project_id = body.get("projectId")
    rated_user_id = body.get("ratedUserId")
    rating_value = body.get("ratingValue")
    review = (body.get("review") or "").strip() or None

    if not project_id or not rated_user_id:
        raise ApiError(400, "projectId dan ratedUserId wajib diisi")

    if rating_value is None:
        raise ApiError(400, "Rating wajib diisi sebelum disimpan.")

    try:
        rating_int = int(rating_value)
    except (ValueError, TypeError):
        raise ApiError(400, "Rating harus berupa angka 1 sampai 5")

    if rating_int < 1 or rating_int > 5:
        raise ApiError(400, "Nilai rating harus antara 1 dan 5")

    project = Project.objects.filter(project_id=int(project_id)).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")

    if project.user_id != owner.id_pengguna:
        raise ApiError(403, "Hanya Project Owner yang dapat memberikan rating")

    if (project.status or "").upper() not in ("COMPLETED", "DONE"):
        raise ApiError(400, "Proyek harus berstatus selesai sebelum memberikan rating")

    if int(rated_user_id) == owner.id_pengguna:
        raise ApiError(400, "Project Owner tidak dapat memberi rating kepada diri sendiri")

    rated_user = CollabUser.objects.filter(id_pengguna=int(rated_user_id)).first()
    if not rated_user:
        raise ApiError(404, "Pengguna tidak ditemukan.")

    is_member = Collaboration.objects.filter(
        project_id=project.project_id,
        id_pengguna=rated_user.id_pengguna,
        status__iexact="ACCEPTED",
    ).exists()
    if not is_member:
        raise ApiError(400, "Pengguna harus merupakan kolaborator yang diterima pada proyek ini")

    if ProjectRating.objects.filter(project_id=project.project_id, rated_user_id=rated_user.id_pengguna).exists():
        raise ApiError(409, "Anda sudah memberikan rating kepada collaborator ini.")

    rating = ProjectRating.objects.create(
        project_id=project.project_id,
        rated_user_id=rated_user.id_pengguna,
        owner_user_id=owner.id_pengguna,
        rating_value=rating_int,
        review=review,
    )

    log_activity(owner, project, f"Rated {rated_user.nama_lengkap} ({rating_int}/5) on {project.title}", action="RATING_GIVEN")
    create_notification(
        recipient_user_id=rated_user.id_pengguna,
        actor_user_id=owner.id_pengguna,
        project_id=project.project_id,
        type_name="RATING_RECEIVED",
        title="Rating & Review Baru",
        message=f"{owner.nama_lengkap} memberikan rating {rating_int}/5 untuk kontribusi Anda di proyek '{project.title}'.",
    )

    return success_response(
        data=_rating_to_dict(rating, owner, request),
        message="Rating berhasil disimpan.",
    )


@api_view(["GET"])
def get_user_ratings(request, user_id: int):
    """
    [UC #11 Melihat Rating | GET /api/v1/ratings/users/<user_id>]
    Menghitung rata-rata rating secara dinamis (Avg), total ulasan, dan daftar
    seluruh ulasan yang pernah diterima pengguna.
    """
    viewer = get_authenticated_user(request, required=False)
    user = CollabUser.objects.filter(id_pengguna=user_id).first()
    if not user:
        raise ApiError(404, "Pengguna tidak ditemukan.")

    ratings_qs = ProjectRating.objects.filter(rated_user_id=user_id).order_by("-created_at")
    avg_val = ratings_qs.aggregate(avg=Avg("rating_value"))["avg"]
    total = ratings_qs.count()

    return success_response(
        data={
            "userId": user.id_pengguna,
            "namaLengkap": user.nama_lengkap,
            "profilePicture": normalize_media_url(user.profile_picture, request),
            "averageRating": round(float(avg_val), 2) if avg_val is not None else 0.0,
            "totalRatings": total,
            "ratings": [_rating_to_dict(r, viewer or user, request) for r in ratings_qs],
        },
        message="User ratings retrieved successfully",
    )


@api_view(["GET"])
def get_user_average_rating(request, user_id: int):
    """
    [UC #11 Ringkasan Rating | GET /api/v1/ratings/users/<user_id>/average]
    Mengembalikan nilai rata-rata dan total ulasan untuk ditampilkan pada kartu profil.
    """
    user = CollabUser.objects.filter(id_pengguna=user_id).first()
    if not user:
        raise ApiError(404, "Pengguna tidak ditemukan.")

    ratings_qs = ProjectRating.objects.filter(rated_user_id=user_id)
    avg_val = ratings_qs.aggregate(avg=Avg("rating_value"))["avg"]
    total = ratings_qs.count()

    return success_response(
        data={
            "userId": user.id_pengguna,
            "namaLengkap": user.nama_lengkap,
            "profilePicture": normalize_media_url(user.profile_picture, request),
            "averageRating": round(float(avg_val), 2) if avg_val is not None else 0.0,
            "totalRatings": total,
            "totalReviews": total,
        },
        message="Average rating retrieved successfully",
    )


@api_view(["GET"])
def get_project_ratings(request, project_id: int):
    """
    [UC #11 Daftar Rating Proyek | GET /api/v1/ratings/projects/<project_id>]
    Mengambil seluruh rating yang telah diberikan dalam suatu proyek.
    """
    viewer = get_authenticated_user(request, required=False)
    project = Project.objects.filter(project_id=project_id).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")

    ratings_qs = ProjectRating.objects.filter(project_id=project_id).order_by("-created_at")
    return success_response(
        data=[_rating_to_dict(r, viewer, request) for r in ratings_qs],
        message="Project ratings retrieved successfully",
    )
