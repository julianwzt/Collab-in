from django.db.models import Avg, Q
from rest_framework.decorators import api_view

from apps.collaborations.models import Collaboration
from apps.core.auth import get_authenticated_user
from apps.core.responses import success_response
from apps.core.storage import normalize_media_url
from apps.core.timezone_utils import format_datetime, get_user_timezone
from apps.projects.models import Project
from apps.projects.services import project_to_dict
from apps.ratings.models import ProjectRating
from apps.users.models import CollabUser


@api_view(["GET"])
def global_search(request):
    """
    [UC #3 Pencarian Pengguna & UC #4 Pencarian Proyek | GET /api/v1/search]
    Mencari pengguna (nama, username, keahlian, posisi, institusi, relasi UserSkill)
    beserta rata-rata ratingnya, serta proyek aktif (visibility PUBLIC atau milik/diikuti).
    """
    user = get_authenticated_user(request, required=False)
    query = (request.query_params.get("query") or request.query_params.get("q") or "").strip()
    tz_name = get_user_timezone(user)

    if not query:
        return success_response(data={"users": [], "projects": []}, message="Search results found")

    # DPPL UC #3: mencari pengguna berdasarkan nama, username, atau skill tags
    users_qs = CollabUser.objects.filter(
        Q(nama_lengkap__icontains=query)
        | Q(username__icontains=query)
        | Q(keahlian__icontains=query)
        | Q(posisi_saat_ini__icontains=query)
        | Q(institusi__icontains=query)
        | Q(user_skills__skill__skill_name__icontains=query)
    ).distinct()

    user_results = []
    for u in users_qs:
        avg = ProjectRating.objects.filter(rated_user_id=u.id_pengguna).aggregate(avg=Avg("rating_value"))["avg"]
        user_results.append(
            {
                "userId": u.id_pengguna,
                "namaLengkap": u.nama_lengkap,
                "username": u.username or "",
                "profilePicture": normalize_media_url(u.profile_picture, request),
                "bio": u.bio or "",
                "institusi": u.institusi or "",
                "posisiSaatIni": u.posisi_saat_ini or "",
                "keahlian": u.get_skills_list(),
                "averageRating": round(float(avg), 2) if avg is not None else 0.0,
            }
        )

    projects_qs = (
        Project.objects.select_related("user")
        .prefetch_related("categories", "project_skills__skill")
        .exclude(status__iexact="DELETED")
        .filter(
            Q(title__icontains=query)
            | Q(description__icontains=query)
            | Q(categories__category__icontains=query)
            | Q(project_skills__skill__skill_name__icontains=query)
        )
        .distinct()
    )

    if user:
        joined_ids = list(
            Collaboration.objects.filter(id_pengguna=user.id_pengguna, status__iexact="ACCEPTED").values_list(
                "project_id", flat=True
            )
        )
        projects_qs = projects_qs.filter(Q(visibility__iexact="PUBLIC") | Q(user=user) | Q(project_id__in=joined_ids))
    else:
        projects_qs = projects_qs.filter(visibility__iexact="PUBLIC")

    project_results = [project_to_dict(p, user, request) for p in projects_qs]

    return success_response(
        data={
            "users": user_results,
            "projects": project_results,
            "searchedAt": format_datetime(None, tz_name),
        },
        message="Search results found",
    )
