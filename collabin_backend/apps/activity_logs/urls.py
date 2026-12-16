from django.urls import path
from apps.activity_logs import views

urlpatterns = [
    path("activity-logs", views.get_my_activity_logs),
    path("activity-logs/recap", views.get_activity_recap),
]
