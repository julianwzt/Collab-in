from django.db import models
from django.utils import timezone


class Collaboration(models.Model):
    collaboration_id = models.AutoField(primary_key=True)
    project_id = models.IntegerField(db_index=True)
    id_pengguna = models.IntegerField(db_index=True)
    role = models.CharField(max_length=255)
    status = models.CharField(max_length=50, default="PENDING")
    join_date = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "collaboration"
        ordering = ["-join_date"]


class Recommendation(models.Model):
    recommendation_id = models.AutoField(primary_key=True)
    rec_user = models.IntegerField(db_index=True)
    to_user = models.IntegerField(db_index=True)
    project_id = models.IntegerField(db_index=True)
    message = models.TextField(blank=True, default="")
    status = models.CharField(max_length=30, default="PENDING")
    timestamp = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "recommendations"
        ordering = ["-timestamp"]
