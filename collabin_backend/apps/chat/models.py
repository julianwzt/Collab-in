from django.db import models
from django.utils import timezone


class ProjectMessage(models.Model):
    message_id = models.BigAutoField(primary_key=True)
    project_id = models.IntegerField(db_index=True)
    sender_id = models.IntegerField()
    text = models.TextField()
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "project_messages"
        ordering = ["message_id"]


class ProjectMessageRead(models.Model):
    read_id = models.BigAutoField(primary_key=True)
    project_id = models.IntegerField()
    user_id = models.IntegerField()
    last_read_message_id = models.BigIntegerField(default=0)

    class Meta:
        db_table = "project_message_reads"
        unique_together = ("project_id", "user_id")
