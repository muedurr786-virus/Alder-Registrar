from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator, MaxValueValidator
from django.db import models


def student_avatar_path(instance, filename):
    ext = filename.rsplit(".", 1)[-1].lower()
    return f"avatars/student_{instance.student_code}.{ext}"


class StudentProfile(models.Model):
    STATUS_CHOICES = [
        ("active", "Active"),
        ("inactive", "Inactive"),
        ("graduated", "Graduated"),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="student_profile",
    )
    student_code = models.CharField(max_length=32, unique=True)
    full_name = models.CharField(max_length=120)
    phone = models.CharField(max_length=32, blank=True)
    department = models.CharField(max_length=80)
    semester = models.CharField(max_length=40)
    date_of_birth = models.DateField(null=True, blank=True)
    address = models.CharField(max_length=240, blank=True)
    guardian_name = models.CharField(max_length=120, blank=True)
    guardian_phone = models.CharField(max_length=32, blank=True)
    bio = models.TextField(max_length=500, blank=True)
    avatar = models.ImageField(upload_to=student_avatar_path, null=True, blank=True)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default="active")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["full_name"]

    def __str__(self):
        return f"{self.full_name} ({self.student_code})"

    @property
    def attendance_rate(self):
        records = self.attendance_records.all()
        total = records.count()
        if total == 0:
            return 100.0
        attended = records.filter(status__in=["present", "late", "excused"]).count()
        return round((attended / total) * 100, 1)

    @property
    def cumulative_gpa(self):
        points_map = {
            "A+": 4.0, "A": 4.0, "A-": 3.7,
            "B+": 3.3, "B": 3.0, "B-": 2.7,
            "C+": 2.3, "C": 2.0, "C-": 1.7,
            "D": 1.0, "F": 0.0,
        }
        grades = self.grades.all()
        if not grades:
            return 0.0
        total = sum(points_map.get(g.letter_grade, 0.0) for g in grades)
        return round(total / len(grades), 2)


class Course(models.Model):
    code = models.CharField(max_length=20, unique=True)
    title = models.CharField(max_length=120)
    department = models.CharField(max_length=80)
    instructor = models.CharField(max_length=100)
    credits = models.DecimalField(
        max_digits=4,
        decimal_places=1,
        default=Decimal("3.0"),
        validators=[MinValueValidator(Decimal("0.5")), MaxValueValidator(Decimal("12.0"))],
    )
    semester = models.CharField(max_length=40)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return f"{self.code} — {self.title}"


class Attendance(models.Model):
    STATUS_CHOICES = [
        ("present", "Present"),
        ("late", "Late"),
        ("absent", "Absent"),
        ("excused", "Excused"),
    ]

    student = models.ForeignKey(
        StudentProfile, on_delete=models.CASCADE, related_name="attendance_records"
    )
    course = models.ForeignKey(
        Course, on_delete=models.CASCADE, related_name="attendance_records"
    )
    date = models.DateField()
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default="present")
    note = models.CharField(max_length=240, blank=True)
    marked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("student", "course", "date")
        ordering = ["-date"]

    def __str__(self):
        return f"{self.student.student_code} · {self.course.code} · {self.date} ({self.status})"


class Grade(models.Model):
    TYPE_CHOICES = [
        ("assignment", "Assignment"),
        ("quiz", "Quiz"),
        ("midterm", "Midterm"),
        ("final", "Final"),
        ("lab", "Lab"),
    ]

    student = models.ForeignKey(
        StudentProfile, on_delete=models.CASCADE, related_name="grades"
    )
    course = models.ForeignKey(
        Course, on_delete=models.CASCADE, related_name="grades"
    )
    assessment_title = models.CharField(max_length=120)
    assessment_type = models.CharField(max_length=16, choices=TYPE_CHOICES, default="midterm")
    score = models.DecimalField(max_digits=6, decimal_places=2, validators=[MinValueValidator(0)])
    max_score = models.DecimalField(max_digits=6, decimal_places=2, default=Decimal("100.00"))
    letter_grade = models.CharField(max_length=2, editable=False)
    semester = models.CharField(max_length=40)
    remarks = models.CharField(max_length=300, blank=True)
    graded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["course__code", "assessment_title"]

    def compute_letter(self):
        if not self.max_score:
            return "F"
        pct = (float(self.score) / float(self.max_score)) * 100
        if pct >= 93: return "A+"
        if pct >= 88: return "A"
        if pct >= 84: return "A-"
        if pct >= 80: return "B+"
        if pct >= 76: return "B"
        if pct >= 72: return "B-"
        if pct >= 68: return "C+"
        if pct >= 64: return "C"
        if pct >= 60: return "C-"
        if pct >= 50: return "D"
        return "F"

    def save(self, *args, **kwargs):
        if self.score > self.max_score:
            raise ValueError("Score cannot exceed max_score.")
        self.letter_grade = self.compute_letter()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.student.student_code} · {self.course.code} · {self.assessment_title} ({self.letter_grade})"
