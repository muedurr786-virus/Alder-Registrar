import { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { ConfirmModal } from '../ConfirmModal';
import { createCourse, deleteCourse, updateCourse } from '../../lib/dataService';
import { getFriendlyFirestoreError } from '../../lib/firebase';
import { DEPARTMENTS, SEMESTERS, type CourseRecord } from '../../types/models';

interface AdminCoursesViewProps {
  courses: CourseRecord[];
  onRefresh: () => Promise<void>;
}

const emptyCourse = () => ({
  code: '',
  title: '',
  department: DEPARTMENTS[0],
  instructor: '',
  credits: 3,
  semester: SEMESTERS[2],
  isActive: true,
});

export function AdminCoursesView({ courses, onRefresh }: AdminCoursesViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CourseRecord | null>(null);
  const [form, setForm] = useState(emptyCourse);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CourseRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyCourse());
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (course: CourseRecord) => {
    setEditing(course);
    setForm({
      code: course.code,
      title: course.title,
      department: course.department,
      instructor: course.instructor,
      credits: course.credits,
      semester: course.semester,
      isActive: course.isActive,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateCourse(editing.id, form);
      } else {
        await createCourse(form);
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err) {
      setError(getFriendlyFirestoreError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCourse(deleteTarget.id);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      setError(getFriendlyFirestoreError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Courses</h1>
          <p className="mt-1 text-sm text-[#64748B] tabular-nums">{courses.length} catalog entries</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] whitespace-nowrap self-start cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Add course
        </button>
      </div>

      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB]">
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Code</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Title</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Department</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Instructor</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Credits</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Status</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {courses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-[#334155]">No courses created yet</p>
                    <p className="mt-1 text-xs text-[#64748B]">Add your first course to begin tracking attendance and grades.</p>
                  </td>
                </tr>
              ) : (
                courses.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8F9FB]">
                    <td className="py-3 px-4 text-xs font-mono font-medium text-[#1E3A5F] whitespace-nowrap">
                      {c.code}
                    </td>
                    <td className="py-3 px-4 text-sm font-medium text-[#0F172A]">{c.title}</td>
                    <td className="py-3 px-4 text-sm text-[#475569]">{c.department}</td>
                    <td className="py-3 px-4 text-sm text-[#475569]">{c.instructor}</td>
                    <td className="py-3 px-4 text-sm font-mono tabular-nums text-right text-[#0F172A]">
                      {c.credits}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span className={c.isActive ? 'text-[#15803D]' : 'text-[#64748B]'}>
                        {c.isActive ? 'Active' : 'Archived'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="p-1.5 text-[#475569] hover:text-[#1E3A5F] hover:bg-[#EFF6FF] rounded-md cursor-pointer"
                          aria-label={`Edit ${c.code}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          className="p-1.5 text-[#475569] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md cursor-pointer"
                          aria-label={`Delete ${c.code}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg bg-white border border-[#E4E7EC] rounded-xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-[#0F172A]">
                {editing ? 'Edit course' : 'Add course'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#64748B] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Course code</label>
                  <input
                    required
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    placeholder="CS-204"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Title</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Data Structures & Algorithms"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Department</label>
                  <select
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Semester</label>
                  <select
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                  >
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#334155] mb-1">Instructor</label>
                  <input
                    required
                    value={form.instructor}
                    onChange={(e) => setForm({ ...form, instructor: e.target.value })}
                    placeholder="Dr. Hannah Morales"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Credits</label>
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    required
                    value={form.credits}
                    onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-[#334155]">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="rounded border-[#CBD5E1]"
                />
                Course is active and visible to students
              </label>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] hover:bg-[#F1F5F9] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Create course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.code || 'course'}?`}
        description="Existing grade and attendance history records will remain intact, but the course will be removed from the catalog."
        confirmLabel="Delete course"
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
