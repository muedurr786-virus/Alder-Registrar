# Alder Registrar — Python Django Backend

Complete Django project mirroring the live Alder Registrar student management system, with:

- **Student-only portal** (`/`, `/profile/`, `/grades/export/`) strictly scoped to `request.user`
- **Profile picture uploads** via `ImageField` (`Pillow`) validated for type and size (max 5 MB)
- **Separate Admin Panel** (`/admin/`) with exclusive permission to create and delete student IDs, plus manage courses, attendance roll calls, and grades with inline editing and bulk actions

## Local Setup

```bash
cd django_backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt

python manage.py makemigrations students
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

- Student Portal: `http://127.0.0.1:8000/`
- Separate Admin Console: `http://127.0.0.1:8000/admin/`
