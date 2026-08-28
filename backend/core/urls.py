from django.urls import path

from . import views

urlpatterns = [
    path("components", views.ComponentListView.as_view(), name="components-list"),
    path(
        "learning-paths",
        views.LearningPathListCreateView.as_view(),
        name="learning-paths-list-create",
    ),
    path(
        "learning-paths/<str:pk>",
        views.LearningPathDetailView.as_view(),
        name="learning-path-detail",
    ),
    path(
        "learning-paths/<str:pk>/evaluate",
        views.LearningPathEvaluateView.as_view(),
        name="learning-path-evaluate",
    ),
]
