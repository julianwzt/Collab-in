from django.conf import settings
from rest_framework.decorators import api_view

from apps.core.exceptions import ApiError
from apps.core.responses import success_response
from apps.notifications.services import check_project_deadline_reminders


@api_view(["GET"])
def health_check(request):
    return success_response(
        data={"status": "ok", "service": "collabin-django"},
        message="Collab-in API is running",
    )


@api_view(["GET", "POST"])
def cron_deadline_reminders(request):
    if settings.CRON_SECRET:
        auth = request.headers.get("Authorization", "")
        if auth != f"Bearer {settings.CRON_SECRET}":
            raise ApiError(401, "Invalid cron secret")
    sent = check_project_deadline_reminders()
    return success_response(data={"notificationsSent": sent}, message="Deadline reminders processed")
