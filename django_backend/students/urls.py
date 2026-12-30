from django.urls import path
from . import views

urlpatterns = [
    path("", views.student_dashboard, name="student_dashboard"),
    path("profile/", views.student_profile_edit, name="student_profile_edit"),
    path("profile/avatar/delete/", views.student_avatar_delete, name="student_avatar_delete"),
    path("profile/details/clear/", views.student_profile_clear_details, name="student_profile_clear_details"),
    path("grades/export/", views.student_grades_csv, name="student_grades_csv"),
]
