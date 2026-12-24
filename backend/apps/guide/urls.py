from django.urls import path
from .views import ask_guide_view

urlpatterns = [
    path("ask/", ask_guide_view, name="guide-ask"),
]
