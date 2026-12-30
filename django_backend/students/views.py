import csv
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from .forms import StudentProfileForm
from .models import StudentProfile


@login_required
def student_dashboard(request):
    """Student-only dashboard strictly scoped to request.user."""
    profile = get_object_or_404(StudentProfile, user=request.user)
    attendance = profile.attendance_records.select_related("course")[:10]
    grades = profile.grades.select_related("course").all()
    return render(
        request,
        "students/dashboard.html",
        {
            "profile": profile,
            "attendance": attendance,
            "grades": grades,
            "attendance_rate": profile.attendance_rate,
            "gpa": profile.cumulative_gpa,
        },
    )


@login_required
def student_profile_edit(request):
    """Edit own profile details and upload or replace profile picture."""
    profile = get_object_or_404(StudentProfile, user=request.user)
    if request.method == "POST":
        form = StudentProfileForm(request.POST, request.FILES, instance=profile)
        if form.is_valid():
            form.save()
            messages.success(request, "Your profile details and photo were updated.")
            return redirect("student_profile_edit")
    else:
        form = StudentProfileForm(instance=profile)
    return render(request, "students/profile_edit.html", {"profile": profile, "form": form})


@login_required
def student_avatar_delete(request):
    """Delete only the authenticated student's own profile picture."""
    profile = get_object_or_404(StudentProfile, user=request.user)
    if request.method == "POST" and profile.avatar:
        profile.avatar.delete(save=True)
        messages.success(request, "Your profile picture has been deleted.")
    return redirect("student_profile_edit")


@login_required
def student_profile_clear_details(request):
    """Clear only editable personal details while keeping the admin-assigned Student ID intact."""
    profile = get_object_or_404(StudentProfile, user=request.user)
    if request.method == "POST":
        profile.phone = ""
        profile.date_of_birth = None
        profile.address = ""
        profile.guardian_name = ""
        profile.guardian_phone = ""
        profile.bio = ""
        profile.save(update_fields=[
            "phone", "date_of_birth", "address",
            "guardian_name", "guardian_phone", "bio", "updated_at",
        ])
        messages.success(request, "Your personal details were cleared. Your Student ID remains active.")
    return redirect("student_profile_edit")


@login_required
def student_grades_csv(request):
    """Export only the authenticated student's own grade report as CSV."""
    profile = get_object_or_404(StudentProfile, user=request.user)
    response = HttpResponse(content_type="text/csv")
    response["Content-Disposition"] = f'attachment; filename="{profile.student_code}-grades.csv"'
    writer = csv.writer(response)
    writer.writerow(["Course Code", "Course Title", "Assessment", "Type", "Score", "Max Score", "Letter Grade", "Semester", "Remarks"])
    for g in profile.grades.select_related("course").all():
        writer.writerow([
            g.course.code,
            g.course.title,
            g.assessment_title,
            g.assessment_type,
            g.score,
            g.max_score,
            g.letter_grade,
            g.semester,
            g.remarks,
        ])
    return response
