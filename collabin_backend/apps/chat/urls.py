from django.urls import path
from apps.chat import views

urlpatterns = [
    path("messages/conversations", views.get_conversations),
    path("messages/project/<int:project_id>", views.project_messages),
]
