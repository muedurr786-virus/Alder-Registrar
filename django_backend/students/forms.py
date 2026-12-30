from django import forms
from .models import StudentProfile


class StudentProfileForm(forms.ModelForm):
    class Meta:
        model = StudentProfile
        fields = [
            "full_name",
            "phone",
            "department",
            "semester",
            "date_of_birth",
            "address",
            "guardian_name",
            "guardian_phone",
            "bio",
            "avatar",
        ]
        widgets = {
            "date_of_birth": forms.DateInput(attrs={"type": "date"}),
            "bio": forms.Textarea(attrs={"rows": 3}),
        }

    def clean_avatar(self):
        avatar = self.cleaned_data.get("avatar")
        if avatar:
            if avatar.size > 5 * 1024 * 1024:
                raise forms.ValidationError("Profile picture must be smaller than 5 MB.")
            if not avatar.content_type in {"image/jpeg", "image/png", "image/webp"}:
                raise forms.ValidationError("Upload a valid JPEG, PNG, or WebP image.")
        return avatar
