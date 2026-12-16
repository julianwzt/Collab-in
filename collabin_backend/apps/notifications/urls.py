from django.urls import path
from apps.notifications import views

urlpatterns = [
    path("notifications", views.get_my_notifications),
    path("notifications/unread", views.get_unread_notifications),
    path("notifications/<int:notification_id>/read", views.mark_notification_read),
    path("notifications/read-all", views.mark_all_notifications_read),
]
