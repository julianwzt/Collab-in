from django.urls import path
from apps.portfolios import views

urlpatterns = [
    path("portfolio", views.get_my_portfolios),
    path("portfolio/<int:user_id>", views.get_user_portfolios),
    path("create/portfolio", views.create_portfolio),
    path("edit/portfolio/<int:portfolio_id>", views.update_portfolio),
    path("delete/portfolio", views.delete_portfolio),
    path("portfolio/<int:portfolio_id>/delete", views.delete_portfolio),
]
