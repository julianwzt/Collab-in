from django.urls import path
from apps.calendars import views

urlpatterns = [
    path("calendar", views.calendar_root),
    path("calendar/filter", views.filter_calendar),
    path("calendar/history", views.calendar_history),
    path("calendar/done", views.mark_as_done),
    path("calendar/<int:event_id>", views.calendar_event_detail),
]
