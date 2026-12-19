from datetime import timedelta
from django.utils import timezone
from apps.collaborations.models import Collaboration
from apps.core.timezone_utils import format_datetime, get_user_timezone
from apps.notifications.models import Notification, ProjectDeadlineNotificationLog
from apps.projects.models import Project


def create_notification(
    recipient_user_id: int,
    type_name: str,
    title: str,
    message: str,
    actor_user_id: int | None = None,
    project_id: int | None = None,
    collaboration_id: int | None = None,
) -> Notification:
    return Notification.objects.create(
        recipient_user_id=recipient_user_id,
        actor_user_id=actor_user_id,
        project_id=project_id,
        collaboration_id=collaboration_id,
        type=type_name,
        title=title,
        message=message,
        is_read=False,
    )


def notify_project_members(project: Project, actor_user_id: int, type_name: str, title: str, message: str):
    """
    [UC #5, UC #8, UC #9, UC #10, UC #14] Mengirim notifikasi ke seluruh anggota proyek
    (Project Owner + kolaborator ACCEPTED) kecuali pengguna pemicu aksi (actor_user_id).
    """
    member_ids = set(
        Collaboration.objects.filter(project_id=project.project_id, status__iexact="ACCEPTED").values_list(
            "id_pengguna", flat=True
        )
    )
    if project.user_id:
        member_ids.add(project.user_id)
    member_ids.discard(actor_user_id)
    for uid in member_ids:
        create_notification(
            recipient_user_id=uid,
            actor_user_id=actor_user_id,
            project_id=project.project_id,
            type_name=type_name,
            title=title,
            message=message,
        )


def check_project_deadline_reminders(target_user_id: int | None = None) -> int:
    """
    Serverless-safe deadline reminder dispatcher (H-30, H-14, H-7, H-3, H-2, H-1, OVERDUE).
    Can be called by Vercel Cron or lazily on notification fetch.
    """
    now = timezone.now()
    today = timezone.localdate(now)
    projects = Project.objects.exclude(status__iexact="DELETED").exclude(status__iexact="COMPLETED").exclude(
        status__iexact="DONE"
    ).filter(deadline__isnull=False)

    created_count = 0
    milestones = {30: "H30", 14: "H14", 7: "H7", 3: "H3", 2: "H2", 1: "H1"}

    for project in projects:
        deadline_local = timezone.localtime(project.deadline).date() if timezone.is_aware(project.deadline) else project.deadline.date()
        days_left = (deadline_local - today).days

        if days_left in milestones:
            reminder_type = milestones[days_left]
            recipients = set(
                Collaboration.objects.filter(project_id=project.project_id, status__iexact="ACCEPTED").values_list(
                    "id_pengguna", flat=True
                )
            )
            if project.user_id:
                recipients.add(project.user_id)

            if target_user_id is not None:
                recipients = {uid for uid in recipients if uid == target_user_id}

            for uid in recipients:
                already_sent = ProjectDeadlineNotificationLog.objects.filter(
                    project_id=project.project_id,
                    recipient_user_id=uid,
                    reminder_type=reminder_type,
                    deadline_snapshot=project.deadline,
                ).exists()
                if already_sent:
                    continue
                create_notification(
                    recipient_user_id=uid,
                    project_id=project.project_id,
                    type_name=f"PROJECT_DEADLINE_{reminder_type}",
                    title="Project Deadline Reminder",
                    message=f"Tenggat waktu proyek '{project.title}' tinggal {days_left} hari lagi.",
                )
                ProjectDeadlineNotificationLog.objects.create(
                    project_id=project.project_id,
                    recipient_user_id=uid,
                    reminder_type=reminder_type,
                    deadline_snapshot=project.deadline,
                )
                created_count += 1

        elif days_left < 0 and project.user_id:
            if target_user_id is not None and project.user_id != target_user_id:
                continue
            last_overdue = (
                ProjectDeadlineNotificationLog.objects.filter(
                    project_id=project.project_id,
                    recipient_user_id=project.user_id,
                    reminder_type="OVERDUE",
                    deadline_snapshot=project.deadline,
                )
                .order_by("-sent_at")
                .first()
            )
            if last_overdue is None or last_overdue.sent_at <= now - timedelta(days=3):
                create_notification(
                    recipient_user_id=project.user_id,
                    project_id=project.project_id,
                    type_name="PROJECT_DEADLINE_OVERDUE",
                    title="Project Deadline Overdue",
                    message=f"Proyek '{project.title}' telah melewati tenggat waktu. Silakan perbarui jadwal atau selesaikan proyek.",
                )
                ProjectDeadlineNotificationLog.objects.create(
                    project_id=project.project_id,
                    recipient_user_id=project.user_id,
                    reminder_type="OVERDUE",
                    deadline_snapshot=project.deadline,
                )
                created_count += 1

    return created_count


def notification_to_dict(notification: Notification, user, request=None) -> dict:
    from apps.core.storage import normalize_media_url

    tz_name = get_user_timezone(user)
    project_info = None
    if notification.project_id:
        proj = Project.objects.filter(project_id=notification.project_id).first()
        if proj:
            project_info = {
                "projectId": proj.project_id,
                "title": proj.title,
                "description": proj.description or "",
                "projectPicture": normalize_media_url(proj.file_url, request),
                "status": proj.status,
            }

    return {
        "notificationId": notification.notification_id,
        "recipientUserId": notification.recipient_user_id,
        "actorUserId": notification.actor_user_id,
        "projectId": notification.project_id,
        "collaborationId": notification.collaboration_id,
        "type": notification.type,
        "title": notification.title,
        "message": notification.message,
        "isRead": notification.is_read,
        "createdAt": format_datetime(notification.created_at, tz_name),
        "readAt": format_datetime(notification.read_at, tz_name),
        "project": project_info,
    }
