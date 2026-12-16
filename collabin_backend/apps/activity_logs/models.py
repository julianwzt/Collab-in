from django.db import models
from django.utils import timezone
from apps.users.models import CollabUser
from apps.projects.models import Project


class ActivityLog(models.Model):
    activity_log_id = models.AutoField(primary_key=True)
    user = models.ForeignKey(CollabUser, on_delete=models.CASCADE, db_column="id_pengguna", related_name="activity_logs")
    project = models.ForeignKey(Project, on_delete=models.CASCADE, db_column="project_id", related_name="activity_logs", null=True, blank=True)
    action = models.CharField(max_length=100, default="GENERAL")
    message = models.CharField(max_length=500)
    is_read = models.BooleanField(default=False)
    timestamp = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "activity_log"
        ordering = ["-timestamp"]
