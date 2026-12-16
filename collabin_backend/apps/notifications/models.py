from django.db import models
from django.utils import timezone


class Notification(models.Model):
    notification_id = models.BigAutoField(primary_key=True)
    recipient_user_id = models.IntegerField(db_index=True)
    actor_user_id = models.IntegerField(null=True, blank=True)
    project_id = models.IntegerField(null=True, blank=True)
    collaboration_id = models.IntegerField(null=True, blank=True)
    type = models.CharField(max_length=100)
    title = models.CharField(max_length=255)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "notifications"
        ordering = ["-created_at"]


class ProjectDeadlineNotificationLog(models.Model):
    deadline_log_id = models.BigAutoField(primary_key=True)
    project_id = models.IntegerField()
    recipient_user_id = models.IntegerField()
    reminder_type = models.CharField(max_length=50)
    deadline_snapshot = models.DateTimeField()
    sent_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "project_deadline_notification_logs"
        indexes = [
            models.Index(fields=["project_id", "recipient_user_id"]),
        ]
