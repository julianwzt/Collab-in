from django.db import models
from django.utils import timezone


class ProjectRating(models.Model):
    rating_id = models.BigAutoField(primary_key=True)
    project_id = models.IntegerField(db_index=True)
    rated_user_id = models.IntegerField(db_index=True)
    owner_user_id = models.IntegerField()
    rating_value = models.IntegerField()
    review = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "project_ratings"
        ordering = ["-created_at"]
        unique_together = ("project_id", "rated_user_id")
