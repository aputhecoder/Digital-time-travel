from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/locations/", include("apps.locations.urls")),
    path("api/v1/research/", include("apps.research.urls")),
    path("api/v1/guide/", include("apps.guide.urls")),
    path("api/v1/narration/", include("apps.narration.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
