from django.contrib import admin
from django.utils.html import format_html
from .models import Attendance, Course, Grade, StudentProfile


class AttendanceInline(admin.TabularInline):
    model = Attendance
    extra = 1
    fields = ("course", "date", "status", "note")


class GradeInline(admin.TabularInline):
    model = Grade
    extra = 1
    fields = ("course", "assessment_title", "assessment_type", "score", "max_score", "letter_grade", "semester")
    readonly_fields = ("letter_grade",)


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = (
        "avatar_preview",
        "student_code",
        "full_name",
        "department",
        "semester",
        "status",
        "attendance_pct",
        "gpa_display",
    )
    list_filter = ("department", "semester", "status")
    search_fields = ("student_code", "full_name", "user__email")
    inlines = [AttendanceInline, GradeInline]

    @admin.display(description="Photo")
    def avatar_preview(self, obj):
        if obj.avatar:
            return format_html(
                '<img src="{}" width="32" height="32" style="border-radius:50%;object-fit:cover;" />',
                obj.avatar.url,
            )
        return "—"

    @admin.display(description="Attendance %")
    def attendance_pct(self, obj):
        return f"{obj.attendance_rate:.1f}%"

    @admin.display(description="GPA")
    def gpa_display(self, obj):
        return f"{obj.cumulative_gpa:.2f}"


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ("code", "title", "department", "instructor", "credits", "semester", "is_active")
    list_filter = ("department", "semester", "is_active")
    search_fields = ("code", "title", "instructor")


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ("date", "student", "course", "status", "note", "marked_by")
    list_filter = ("status", "course", "date")
    search_fields = ("student__full_name", "student__student_code", "course__code")
    date_hierarchy = "date"
    actions = ["mark_present", "mark_absent"]

    @admin.action(description="Mark selected entries as Present")
    def mark_present(self, request, queryset):
        queryset.update(status="present", marked_by=request.user)

    @admin.action(description="Mark selected entries as Absent")
    def mark_absent(self, request, queryset):
        queryset.update(status="absent", marked_by=request.user)


@admin.register(Grade)
class GradeAdmin(admin.ModelAdmin):
    list_display = ("student", "course", "assessment_title", "assessment_type", "score", "max_score", "letter_grade", "semester")
    list_filter = ("assessment_type", "letter_grade", "course", "semester")
    search_fields = ("student__full_name", "student__student_code", "assessment_title")
    readonly_fields = ("letter_grade",)
