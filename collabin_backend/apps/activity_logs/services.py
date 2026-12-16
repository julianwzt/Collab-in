from apps.activity_logs.models import ActivityLog


def log_activity(user, project, message: str, action: str = "GENERAL"):
    ActivityLog.objects.create(
        user=user,
        project=project,
        action=action,
        message=message[:500],
        is_read=False,
    )
