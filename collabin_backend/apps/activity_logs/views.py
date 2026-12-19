from datetime import timedelta
from django.db.models import Q
from django.utils import timezone
from rest_framework.decorators import api_view

from apps.activity_logs.models import ActivityLog
from apps.collaborations.models import Collaboration
from apps.core.auth import get_authenticated_user
from apps.core.responses import success_response
from apps.core.storage import normalize_media_url
from apps.core.timezone_utils import format_datetime, get_user_timezone
from apps.projects.models import Project


@api_view(["GET"])
def get_my_activity_logs(request):
    """
    [UC #7 Melihat Activity Logs | GET /api/v1/activity-logs]
    Alur Utama:
    1. Validasi JWT pengguna.
    2. Ambil daftar ID proyek yang dimiliki (owned) dan yang diikuti (ACCEPTED).
    3. Query ActivityLog milik user atau pada proyek yang dapat diakses.
    4. Terapkan filter opsional berdasarkan query parameter projectId, action, dan date.
    5. Kembalikan daftar log terurut dari waktu terbaru (descending).
    """
    user = get_authenticated_user(request)
    tz_name = get_user_timezone(user)

    # DPPL UC #7: menampilkan catatan aktivitas proyek yang dilakukan oleh semua kolaborator
    owned_ids = list(
        Project.objects.filter(user=user).exclude(status__iexact="DELETED").values_list("project_id", flat=True)
    )
    joined_ids = list(
        Collaboration.objects.filter(id_pengguna=user.id_pengguna, status__iexact="ACCEPTED").values_list("project_id", flat=True)
    )
    accessible_project_ids = set(owned_ids + joined_ids)

    qs = ActivityLog.objects.select_related("user", "project").filter(
        Q(user=user) | Q(project_id__in=accessible_project_ids)
    )

    project_id_param = request.query_params.get("projectId")
    if project_id_param and str(project_id_param).isdigit():
        qs = qs.filter(project_id=int(project_id_param))

    action_param = (request.query_params.get("action") or "").strip()
    if action_param and action_param.upper() != "ALL":
        qs = qs.filter(action__iexact=action_param)

    date_param = (request.query_params.get("date") or "").strip()

    items = []
    for log in qs.order_by("-timestamp"):
        formatted_ts = format_datetime(log.timestamp, tz_name)
        if date_param and formatted_ts and not formatted_ts.startswith(date_param):
            continue
        items.append(
            {
                "activityLogId": log.activity_log_id,
                "userId": log.user.id_pengguna,
                "namaLengkap": log.user.nama_lengkap,
                "profilePicture": normalize_media_url(log.user.profile_picture, request),
                "projectId": log.project.project_id if log.project else None,
                "projectTitle": log.project.title if log.project else None,
                "action": log.action,
                "message": log.message,
                "isRead": log.is_read,
                "timestamp": formatted_ts,
            }
        )

    return success_response(data=items, message="Activity logs retrieved successfully")


@api_view(["GET"])
def get_activity_recap(request):
    """
    [UC #13 Melihat Recap Aktivitas | GET /api/v1/activity-logs/recap]
    Alur Utama:
    1. Validasi JWT pengguna.
    2. Ambil ActivityLog milik user selama 370 hari terakhir.
    3. Kelompokkan jumlah kontribusi per tanggal (YYYY-MM-DD) untuk heatmap/kalender.
    4. Hitung ringkasan statistik: ownedProjectsCount, collaborationProjectsCount,
       contributionActsCount, dan activeProjectsCount.
    5. Kembalikan statistik, peta dailyContributions, dan maksimal 30 recentActivities.
    """
    user = get_authenticated_user(request)
    tz_name = get_user_timezone(user)

    one_year_ago = timezone.now() - timedelta(days=370)
    logs = ActivityLog.objects.select_related("project").filter(
        user=user, timestamp__gte=one_year_ago
    ).order_by("-timestamp")

    daily_contributions: dict[str, int] = {}
    recent_activities = []

    for log in logs:
        ts_str = format_datetime(log.timestamp, tz_name)
        if ts_str:
            day_key = ts_str[:10]
            daily_contributions[day_key] = daily_contributions.get(day_key, 0) + 1
        recent_activities.append(
            {
                "activityLogId": log.activity_log_id,
                "namaLengkap": user.nama_lengkap,
                "projectId": log.project.project_id if log.project else None,
                "projectTitle": log.project.title if log.project else None,
                "action": log.action,
                "message": log.message,
                "timestamp": ts_str,
            }
        )

    owned_projects = Project.objects.filter(user=user).exclude(status__iexact="DELETED")
    owned_count = owned_projects.count()

    accepted_collabs = Collaboration.objects.filter(id_pengguna=user.id_pengguna, status__iexact="ACCEPTED")
    joined_project_ids = list(accepted_collabs.values_list("project_id", flat=True))
    joined_projects = Project.objects.filter(project_id__in=joined_project_ids).exclude(status__iexact="DELETED")
    collab_count = joined_projects.count()

    active_statuses = {"OPEN", "NOT OPEN", "HOLD", "SEDANG BERJALAN", "BELUM DIMULAI"}
    active_owned = sum(1 for p in owned_projects if (p.status or "").upper() in active_statuses)
    active_joined = sum(1 for p in joined_projects if (p.status or "").upper() in active_statuses)

    data = {
        "dailyContributions": daily_contributions,
        "totalContributions": sum(daily_contributions.values()),
        "ownedProjectsCount": owned_count,
        "collaborationProjectsCount": collab_count,
        "contributionActsCount": logs.count(),
        "activeProjectsCount": active_owned + active_joined,
        "recentActivities": recent_activities[:30],
    }
    return success_response(data=data, message="Activity recap retrieved successfully")
