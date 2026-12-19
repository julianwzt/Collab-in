from django.db.models import Q
from django.utils import timezone
from rest_framework.decorators import api_view

from apps.activity_logs.services import log_activity
from apps.calendars.models import CalendarEvent
from apps.collaborations.models import Collaboration
from apps.core.auth import get_authenticated_user
from apps.core.exceptions import ApiError
from apps.core.responses import success_response
from apps.core.storage import normalize_media_url
from apps.core.timezone_utils import format_datetime, get_user_timezone, parse_datetime_input
from apps.notifications.services import notify_project_members
from apps.projects.models import Project


def _accessible_project_ids(user) -> list[int]:
    owned = list(
        Project.objects.filter(user=user).exclude(status__iexact="DELETED").values_list("project_id", flat=True)
    )
    joined = list(
        Collaboration.objects.filter(id_pengguna=user.id_pengguna, status__iexact="ACCEPTED").values_list(
            "project_id", flat=True
        )
    )
    return list(dict.fromkeys(owned + joined))


def _event_to_dict(event: CalendarEvent, project: Project | None, user, request=None) -> dict:
    tz_name = get_user_timezone(user)
    return {
        "eventId": event.event_id,
        "projectId": event.project_id,
        "projectTitle": project.title if project else "",
        "projectPicture": normalize_media_url(project.file_url, request) if project else None,
        "title": event.title or (project.title if project else "Tugas"),
        "description": event.description or (project.description if project else ""),
        "sprint": event.sprint or "Sprint 1",
        "deadline": format_datetime(event.deadline, tz_name),
        "reminderSettings": format_datetime(event.reminder_settings, tz_name),
        "assignedTo": event.assigned_to,
        "progress": event.progress,
        "notes": event.notes or "",
        "attachmentUrl": normalize_media_url(event.attachment_url, request),
        "isDone": bool(event.is_done),
        "isProjectDeadline": False,
        "updatedAt": format_datetime(event.updated_at, tz_name),
    }


def _project_deadline_to_dict(project: Project, user, is_done: bool, request=None) -> dict:
    tz_name = get_user_timezone(user)
    return {
        "eventId": -project.project_id,  # negative virtual ID to distinguish from custom tasks
        "projectId": project.project_id,
        "projectTitle": project.title,
        "projectPicture": normalize_media_url(project.file_url, request),
        "title": project.title,
        "description": project.description or "",
        "sprint": "Project Deadline",
        "deadline": format_datetime(project.deadline, tz_name),
        "reminderSettings": None,
        "assignedTo": user.id_pengguna,
        "progress": 100 if is_done or (project.status or "").upper() in ("COMPLETED", "DONE") else 50,
        "notes": "",
        "attachmentUrl": normalize_media_url(project.file_url, request),
        "isDone": bool(is_done),
        "isProjectDeadline": True,
        "updatedAt": format_datetime(project.created_at, tz_name),
    }


def _collect_user_calendar_items(user, include_done: bool = False, request=None) -> list[dict]:
    project_ids = _accessible_project_ids(user)
    projects = {
        p.project_id: p
        for p in Project.objects.filter(project_id__in=project_ids).exclude(status__iexact="DELETED")
    }

    items: list[dict] = []

    # 1. Custom Calendar Events / Tasks (DPPL UC #8)
    custom_events = CalendarEvent.objects.filter(
        Q(id_pengguna=user.id_pengguna) | Q(assigned_to=user.id_pengguna) | Q(project_id__in=project_ids)
    ).exclude(title="")

    project_done_markers: dict[int, bool] = {}
    for marker in CalendarEvent.objects.filter(project_id__in=project_ids, id_pengguna=user.id_pengguna, title=""):
        if marker.project_id:
            project_done_markers[marker.project_id] = bool(marker.is_done)

    for ev in custom_events:
        if not include_done and ev.is_done:
            continue
        if include_done and not ev.is_done:
            continue
        proj = projects.get(ev.project_id) if ev.project_id else None
        items.append(_event_to_dict(ev, proj, user, request))

    # 2. Project Deadlines
    for pid, proj in projects.items():
        if not proj.deadline:
            continue
        done_flag = project_done_markers.get(pid, (proj.status or "").upper() in ("COMPLETED", "DONE"))
        if not include_done and done_flag:
            continue
        if include_done and not done_flag:
            continue
        items.append(_project_deadline_to_dict(proj, user, done_flag, request))

    items.sort(key=lambda x: x.get("deadline") or "9999-12-31")
    return items


@api_view(["GET", "POST"])
def calendar_root(request):
    """
    [UC #8 Mengelola Kalender & Tenggat Waktu | GET/POST /api/v1/calendar]
    GET: Menggabungkan CalendarEvent custom (belum selesai) dan virtual deadline Project.
    POST: Validasi title, deadline, reminderSettings, serta keanggotaan proyek;
    simpan CalendarEvent baru; catat ActivityLog ('TASK_CREATED'); dan kirim notifikasi
    ke anggota proyek. Pengingat H-30..H-1/OVERDUE diproses lazy via GET /notifications.
    """
    user = get_authenticated_user(request)

    if request.method == "GET":
        return success_response(
            data=_collect_user_calendar_items(user, include_done=False, request=request),
            message="Calendar retrieved successfully",
        )

    # POST: Create new schedule / task (DPPL UC #8)
    body = request.data or {}
    title = (body.get("title") or "").strip()
    if not title:
        raise ApiError(400, "Judul jadwal atau tugas wajib diisi")

    deadline_dt = parse_datetime_input(body.get("deadline"))
    if deadline_dt is None:
        raise ApiError(400, "Format waktu salah")

    reminder_dt = None
    if body.get("reminderSettings"):
        reminder_dt = parse_datetime_input(body.get("reminderSettings"))
        if reminder_dt is None:
            raise ApiError(400, "Format waktu pengingat salah")

    project = None
    project_id = body.get("projectId")
    if project_id:
        project = Project.objects.filter(project_id=int(project_id)).exclude(status__iexact="DELETED").first()
        if not project:
            raise ApiError(404, "Project not found")
        accessible = set(_accessible_project_ids(user))
        if project.project_id not in accessible:
            raise ApiError(403, "Anda bukan anggota proyek ini")

    progress = int(body.get("progress") or 0)
    progress = max(0, min(100, progress))

    ev = CalendarEvent.objects.create(
        project_id=project.project_id if project else None,
        id_pengguna=user.id_pengguna,
        assigned_to=int(body.get("assignedTo")) if body.get("assignedTo") else user.id_pengguna,
        title=title,
        description=(body.get("description") or "").strip() or None,
        sprint=(body.get("sprint") or "Sprint 1").strip(),
        deadline=deadline_dt,
        reminder_settings=reminder_dt,
        progress=progress,
        notes=(body.get("notes") or "").strip() or None,
        is_done=progress >= 100,
    )

    if project:
        log_activity(user, project, f"Added schedule/task: {ev.title}", action="TASK_CREATED")
        notify_project_members(
            project,
            user.id_pengguna,
            "TASK_CREATED",
            "Jadwal & Tenggat Waktu Baru",
            f"{user.nama_lengkap} menambahkan tugas '{ev.title}' di proyek '{project.title}'.",
        )

    return success_response(
        data=_event_to_dict(ev, project, user, request),
        message="Jadwal berhasil dibuat",
    )


@api_view(["GET"])
def filter_calendar(request):
    """
    [UC #8 Kalender | GET /api/v1/calendar/filter?month=<m>&year=<y>]
    Menyaring item kalender aktif pengguna berdasarkan bulan dan tahun tenggat waktu.
    """
    user = get_authenticated_user(request)
    try:
        month = int(request.query_params.get("month"))
        year = int(request.query_params.get("year"))
    except (TypeError, ValueError):
        raise ApiError(400, "month dan year wajib berupa angka")

    all_items = _collect_user_calendar_items(user, include_done=False, request=request)
    prefix = f"{year:04d}-{month:02d}-"
    filtered = [item for item in all_items if (item.get("deadline") or "").startswith(prefix)]
    return success_response(data=filtered, message="Calendar retrieved successfully")


@api_view(["GET"])
def calendar_history(request):
    """
    [UC #8 Riwayat Tugas | GET /api/v1/calendar/history]
    Mengambil daftar tugas/tenggat waktu yang sudah selesai (is_done=True).
    """
    user = get_authenticated_user(request)
    return success_response(
        data=_collect_user_calendar_items(user, include_done=True, request=request),
        message="Task history retrieved successfully",
    )


@api_view(["PATCH", "DELETE"])
def calendar_event_detail(request, event_id: int):
    """
    [UC #8 Update/Hapus Tugas | PATCH/DELETE /api/v1/calendar/<event_id>]
    PATCH: Memperbarui detail/progres tugas (progress=100 otomatis is_done=True)
    dan mencatat ActivityLog ('TASK_UPDATED').
    DELETE: Menghapus jadwal custom.
    """
    user = get_authenticated_user(request)
    ev = CalendarEvent.objects.filter(event_id=event_id).first()
    if not ev:
        raise ApiError(404, "Jadwal atau tugas tidak ditemukan")

    accessible = set(_accessible_project_ids(user))
    if ev.id_pengguna != user.id_pengguna and ev.assigned_to != user.id_pengguna and (
        ev.project_id not in accessible
    ):
        raise ApiError(403, "Anda tidak memiliki akses ke tugas ini")

    if request.method == "DELETE":
        ev.delete()
        return success_response(data=None, message="Jadwal berhasil dihapus")

    body = request.data or {}
    if "title" in body and body["title"] is not None:
        title = str(body["title"]).strip()
        if title:
            ev.title = title
    if "description" in body and body["description"] is not None:
        ev.description = str(body["description"]).strip()
    if "sprint" in body and body["sprint"] is not None:
        ev.sprint = str(body["sprint"]).strip()
    if "notes" in body and body["notes"] is not None:
        ev.notes = str(body["notes"]).strip()
    if "deadline" in body and body["deadline"]:
        dt = parse_datetime_input(body["deadline"])
        if dt is None:
            raise ApiError(400, "Format waktu salah")
        ev.deadline = dt
    if "progress" in body and body["progress"] is not None:
        try:
            prog = int(body["progress"])
        except (ValueError, TypeError):
            raise ApiError(400, "Progress harus berupa angka 0-100")
        ev.progress = max(0, min(100, prog))
        if ev.progress >= 100:
            ev.is_done = True
    if "isDone" in body and body["isDone"] is not None:
        ev.is_done = bool(body["isDone"])
        if ev.is_done:
            ev.progress = 100

    ev.updated_at = timezone.now()
    ev.save()

    proj = Project.objects.filter(project_id=ev.project_id).first() if ev.project_id else None
    if proj:
        log_activity(user, proj, f"Updated task '{ev.title}' ({ev.progress}%)", action="TASK_UPDATED")

    return success_response(
        data=_event_to_dict(ev, proj, user, request),
        message="Tugas berhasil diperbarui",
    )


@api_view(["PATCH"])
def mark_as_done(request):
    """
    [UC #8 Tandai Selesai | PATCH /api/v1/calendar/done]
    Menandai CalendarEvent custom atau virtual deadline proyek sebagai selesai (100%)
    dan mencatat ActivityLog ('TASK_DONE') untuk deadline proyek.
    """
    user = get_authenticated_user(request)
    body = request.data or {}
    event_id = body.get("eventId")
    project_id = body.get("projectId")

    if event_id is not None and int(event_id) > 0:
        ev = CalendarEvent.objects.filter(event_id=int(event_id)).first()
        if not ev:
            raise ApiError(404, "Event not found")
        ev.is_done = True
        ev.progress = 100
        ev.updated_at = timezone.now()
        ev.save(update_fields=["is_done", "progress", "updated_at"])
        return success_response(data=None, message="Event marked as done successfully")

    if not project_id:
        raise ApiError(400, "projectId atau eventId wajib diisi")

    pid = int(project_id)
    project = Project.objects.filter(project_id=pid).exclude(status__iexact="DELETED").first()
    if not project:
        raise ApiError(404, "Project not found")

    marker, _ = CalendarEvent.objects.get_or_create(
        project_id=pid,
        id_pengguna=user.id_pengguna,
        title="",
        defaults={"is_done": True, "progress": 100},
    )
    marker.is_done = True
    marker.progress = 100
    marker.updated_at = timezone.now()
    marker.save(update_fields=["is_done", "progress", "updated_at"])

    log_activity(user, project, f"Marked project deadline as done: {project.title}", action="TASK_DONE")
    return success_response(data=None, message="Event marked as done successfully")
