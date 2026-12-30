import { useState } from 'react';
import { Check, Copy, FileCode2, Terminal } from 'lucide-react';

// Import raw source strings directly from the actual django_backend/ directory via Vite ?raw
import modelsCode from '../../../django_backend/students/models.py?raw';
import adminCode from '../../../django_backend/students/admin.py?raw';
import viewsCode from '../../../django_backend/students/views.py?raw';
import formsCode from '../../../django_backend/students/forms.py?raw';
import appUrlsCode from '../../../django_backend/students/urls.py?raw';
import settingsCode from '../../../django_backend/sms/settings.py?raw';
import rootUrlsCode from '../../../django_backend/sms/urls.py?raw';
import reqsCode from '../../../django_backend/requirements.txt?raw';

const DJANGO_FILES = [
  { path: 'students/models.py', label: 'models.py', desc: 'StudentProfile (ImageField), Course, Attendance, Grade', content: modelsCode },
  { path: 'students/admin.py', label: 'admin.py', desc: 'Separate Admin Panel with inlines & photo previews', content: adminCode },
  { path: 'students/views.py', label: 'views.py', desc: 'Student-only dashboard, profile edit & CSV export', content: viewsCode },
  { path: 'students/forms.py', label: 'forms.py', desc: 'Profile form with avatar size & MIME validation', content: formsCode },
  { path: 'students/urls.py', label: 'students/urls.py', desc: 'Student portal route definitions', content: appUrlsCode },
  { path: 'sms/urls.py', label: 'sms/urls.py', desc: 'Root URL routing separating /admin/ from portal', content: rootUrlsCode },
  { path: 'sms/settings.py', label: 'settings.py', desc: 'Django 5 settings, MEDIA_ROOT, auth redirects', content: settingsCode },
  { path: 'requirements.txt', label: 'requirements.txt', desc: 'Python dependencies (Django, Pillow)', content: reqsCode },
];

export function DjangoBackendView() {
  const [activePath, setActivePath] = useState(DJANGO_FILES[0].path);
  const [copied, setCopied] = useState(false);

  const activeFile = DJANGO_FILES.find((f) => f.path === activePath) || DJANGO_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Python Django Backend</h1>
        <p className="mt-1 text-sm text-[#64748B] max-w-2xl">
          The repository includes a complete Python Django 5 project under <span className="font-mono text-[#0F172A]">django_backend/</span> matching this system&apos;s data model, photo upload validation, student-only scoping, and separate <span className="font-mono text-[#0F172A]">/admin/</span> panel.
        </p>
      </div>

      {/* Quick Start Card */}
      <section className="bg-[#0F172A] text-[#E2E8F0] rounded-xl p-5">
        <div className="flex items-center gap-2 text-xs font-medium text-[#94A3B8] mb-3">
          <Terminal className="w-4 h-4" aria-hidden="true" />
          Run locally with Python
        </div>
        <pre className="text-xs font-mono leading-relaxed overflow-x-auto text-[#F8FAFC]">{`cd django_backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py makemigrations students && python manage.py migrate
python manage.py createsuperuser
python manage.py runserver`}</pre>
      </section>

      {/* File Browser & Viewer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E4E7EC] bg-[#F8F9FB]">
          <div className="px-4 py-3 border-b border-[#E4E7EC] text-xs font-medium text-[#64748B]">
            Project files
          </div>
          <div className="divide-y divide-[#F1F5F9]">
            {DJANGO_FILES.map((file) => {
              const active = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setActivePath(file.path)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                    active ? 'bg-white text-[#1E3A5F]' : 'text-[#334155] hover:bg-white/60'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileCode2 className="w-4 h-4 shrink-0 text-[#64748B]" aria-hidden="true" />
                    <span className="text-xs font-mono font-medium truncate">{file.path}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#64748B] pl-6 line-clamp-1">{file.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col min-w-0">
          <div className="px-4 py-3 border-b border-[#E4E7EC] flex items-center justify-between gap-4 bg-white">
            <span className="text-xs font-mono font-medium text-[#0F172A] truncate">
              django_backend/{activeFile.path}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-md hover:bg-[#F8F9FB] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono leading-relaxed text-[#0F172A] overflow-auto max-h-[540px] bg-[#FCFDFE]">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
