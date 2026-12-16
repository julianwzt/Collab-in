from django.urls import path
from apps.collaborations import views

urlpatterns = [
    path("collaboration/request/<int:project_id>", views.request_collaboration),
    path("collaboration/action", views.accept_or_decline_collaboration),
    path("collaboration/dashboard", views.get_collaboration_dashboard),
    path("collaboration/project/<int:project_id>/pending", views.get_pending_collaborations),
    path("collaboration/project/<int:project_id>/my-status", views.get_my_project_collaboration_status),
    path("collaboration/project/<int:project_id>/complete", views.complete_project),
    path("collaboration/detail/project/<int:project_id>/", views.get_project_collaborators),
    path("collaboration/detail/project/<int:project_id>", views.get_project_collaborators),
    path("collaboration/<int:collaboration_id>", views.get_collaboration_by_id),
    path("recommendations", views.recommendations_view),
    path("recommendations/<int:rec_id>/respond", views.respond_recommendation),
]
