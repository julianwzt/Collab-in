
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from apps.core.views import health_check

urlpatterns = [
    path("", health_check, name="home"),
    path("admin/", admin.site.urls),

    path("api/v1/", include("apps.users.urls")),
    path("api/v1/", include("apps.projects.urls")),
    path("api/v1/", include("apps.collaborations.urls")),
    path("api/v1/", include("apps.notifications.urls")),
    path("api/v1/", include("apps.activity_logs.urls")),
    path("api/v1/", include("apps.ratings.urls")),
    path("api/v1/", include("apps.portfolios.urls")),
    path("api/v1/", include("apps.calendars.urls")),
    path("api/v1/", include("apps.chat.urls")),
    path("api/v1/", include("apps.search.urls")),
    path("api/v1/", include("apps.core.urls")),
]

if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )
