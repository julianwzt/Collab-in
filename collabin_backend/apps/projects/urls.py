from django.urls import path
from apps.projects import views

urlpatterns = [
    path("create/projects", views.create_project),
    path("users/projects", views.get_my_projects),
    path("projects", views.get_marketplace_projects),
    path("projects/<int:project_id>", views.update_project),
    path("projects/<int:project_id>/view", views.view_project),
    path("delete/projects", views.delete_project),
    path("projects/<int:project_id>/delete", views.delete_project),
]
