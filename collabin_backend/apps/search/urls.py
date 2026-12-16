from django.urls import path
from apps.search import views

urlpatterns = [
    path("search", views.global_search),
]
