from django.urls import path
from apps.users import views

urlpatterns = [
    path("auth/config", views.auth_config),
    path("users/register", views.register_user),
    path("users/verify-email", views.verify_email),
    path("users/resend-verification", views.resend_verification),
    path("users/otp/send", views.send_otp),
    path("users/verify-otp", views.verify_otp),
    path("users/login", views.login_user),
    path("users/login/google", views.login_google),
    path("users/forgot-password", views.forgot_password),
    path("users/reset-password", views.reset_password),
    path("users/change-password", views.change_password),
    path("users/current", views.get_current_user),
    path("profile", views.get_current_user),
    path("users/<int:user_id>", views.get_user_by_id),
    path("update/users/current", views.update_current_user),
    path("delete/users/current", views.delete_current_user),
]
