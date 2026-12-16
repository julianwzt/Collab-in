from django.db import models
from django.utils import timezone


class CalendarEvent(models.Model):
    event_id = models.AutoField(primary_key=True)
    project_id = models.IntegerField(null=True, blank=True, db_index=True)
    id_pengguna = models.IntegerField(null=True, blank=True, db_index=True)
    assigned_to = models.IntegerField(null=True, blank=True)
    title = models.CharField(max_length=255, default="")
    description = models.TextField(null=True, blank=True)
    sprint = models.CharField(max_length=100, default="Sprint 1")
    deadline = models.DateTimeField(null=True, blank=True)
    reminder_settings = models.DateTimeField(null=True, blank=True)
    progress = models.IntegerField(default=0)
    notes = models.TextField(null=True, blank=True)
    attachment_url = models.TextField(null=True, blank=True)
    is_done = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "calendar"
        ordering = ["deadline", "-event_id"]
