from django.db import models
from django.utils import timezone


class Portfolio(models.Model):
    portfolio_id = models.AutoField(primary_key=True)
    id_pengguna = models.IntegerField(db_index=True)
    title = models.CharField(max_length=255)
    description = models.TextField(null=True, blank=True)
    file_url = models.CharField(max_length=500, null=True, blank=True)
    image = models.TextField(null=True, blank=True)
    upload_date = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "portfolio"
        ordering = ["-upload_date"]
