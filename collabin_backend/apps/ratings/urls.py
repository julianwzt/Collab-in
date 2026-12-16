from django.urls import path
from apps.ratings import views

urlpatterns = [
    path("ratings", views.create_rating),
    path("ratings/users/<int:user_id>", views.get_user_ratings),
    path("ratings/users/<int:user_id>/average", views.get_user_average_rating),
    path("ratings/projects/<int:project_id>", views.get_project_ratings),
]
