from django.urls import path
from apps.core import views

urlpatterns = [
    path("health", views.health_check),
    path("cron/deadline-reminders", views.cron_deadline_reminders),
]
