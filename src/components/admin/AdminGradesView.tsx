import { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ConfirmModal } from '../ConfirmModal';
import { createGradeRecord, deleteGradeRecord, updateGradeRecord } from '../../lib/dataService';
import { getFriendlyFirestoreError } from '../../lib/firebase';
import {
  computeLetterGrade,
  downloadCsv,
  SEMESTERS,
  type AssessmentType,
  type CourseRecord,
  type GradeRecord,
  type StudentRecord,
} from '../../types/models';

interface AdminGradesViewProps {
  students: StudentRecord[];
  courses: CourseRecord[];
  grades: GradeRecord[];
  adminEmail: string;
  onRefresh: () => Promise<void>;
}

const ASSESSMENT_TYPES: AssessmentType[] = ['assignment', 'quiz', 'midterm', 'final', 'lab'];

export function AdminGradesView({
  students,
  courses,
  grades,
  adminEmail,
  onRefresh,
}: AdminGradesViewProps) {
  const [courseFilter, setCourseFilter] = useState('all');
  const [studentFilter, setStudentFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GradeRecord | null>(null);
  const [form, setForm] = useState({
    studentId: '',
    courseId: '',
    assessmentTitle: '',
    assessmentType: 'midterm' as AssessmentType,
    score: 85,
    maxScore: 100,
    semester: SEMESTERS[2],
    remarks: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GradeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    return grades.filter((g) => {
      if (courseFilter !== 'all' && g.courseId !== courseFilter) return false;
      if (studentFilter !== 'all' && g.studentId !== studentFilter) return false;
      return true;
    });
  }, [grades, courseFilter, studentFilter]);

  const previewLetter = computeLetterGrade(Number(form.score) || 0, Number(form.maxScore) || 100);

  const openCreate = () => {
    setEditing(null);
    setForm({
      studentId: students[0]?.id || '',
      courseId: courses[0]?.id || '',
      assessmentTitle: '',
      assessmentType: 'midterm',
      score: 85,
      maxScore: 100,
      semester: SEMESTERS[2],
      remarks: '',
    });
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (g: GradeRecord) => {
    setEditing(g);
    setForm({
      studentId: g.studentId,
      courseId: g.courseId,
      assessmentTitle: g.assessmentTitle,
      assessmentType: g.assessmentType,
      score: g.score,
      maxScore: g.maxScore,
      semester: g.semester,
      remarks: g.remarks,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const student = students.find((s) => s.id === form.studentId);
    const course = courses.find((c) => c.id === form.courseId);
    if (!student || !course) {
      setError('Please select a valid student and course.');
      return;
    }
    if (form.score > form.maxScore) {
      setError('Score cannot exceed maximum score.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        student,
        course,
        assessmentTitle: form.assessmentTitle,
        assessmentType: form.assessmentType,
        score: form.score,
        maxScore: form.maxScore,
        semester: form.semester,
        remarks: form.remarks,
        gradedBy: adminEmail,
      };
      if (editing) {
        await updateGradeRecord(editing.id, payload);
      } else {
        await createGradeRecord(payload);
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
      await deleteGradeRecord(deleteTarget.id);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      setError(getFriendlyFirestoreError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      'grade-report-all.csv',
      ['Student', 'Course Code', 'Course Title', 'Assessment', 'Type', 'Score', 'Max Score', 'Letter', 'Semester', 'Remarks'],
      filtered.map((g) => [
        g.studentName,
        g.courseCode,
        g.courseTitle,
        g.assessmentTitle,
        g.assessmentType,
        g.score,
        g.maxScore,
        g.letterGrade,
        g.semester,
        g.remarks,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Grade Reporting</h1>
          <p className="mt-1 text-sm text-[#64748B] tabular-nums">{filtered.length} assessment records</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8F9FB] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={students.length === 0 || courses.length === 0}
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Record grade
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={studentFilter}
          onChange={(e) => setStudentFilter(e.target.value)}
          aria-label="Filter by student"
          className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
        >
          <option value="all">All students</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.fullName} ({s.studentCode})
            </option>
          ))}
        </select>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          aria-label="Filter by course"
          className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
        >
          <option value="all">All courses</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB]">
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Student</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Course</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Assessment</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Type</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Score</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Grade</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-sm text-[#64748B]">
                    No grades recorded yet. Click "Record grade" to publish an assessment score.
                  </td>
                </tr>
              ) : (
                filtered.map((g) => (
                  <tr key={g.id} className="hover:bg-[#F8F9FB]">
                    <td className="py-3 px-4 text-sm font-medium text-[#0F172A] whitespace-nowrap">{g.studentName}</td>
                    <td className="py-3 px-4 text-sm text-[#475569] whitespace-nowrap">
                      <span className="font-mono text-xs text-[#64748B] mr-1.5">{g.courseCode}</span>
                      {g.courseTitle}
                    </td>
                    <td className="py-3 px-4 text-sm text-[#0F172A]">{g.assessmentTitle}</td>
                    <td className="py-3 px-4 text-xs text-[#64748B] capitalize">{g.assessmentType}</td>
                    <td className="py-3 px-4 text-sm font-mono tabular-nums text-right text-[#0F172A] whitespace-nowrap">
                      {g.score} / {g.maxScore}
                    </td>
                    <td className="py-3 px-4 text-sm font-mono font-semibold text-right text-[#1E3A5F]">
                      {g.letterGrade}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(g)}
                          className="p-1.5 text-[#475569] hover:text-[#1E3A5F] hover:bg-[#EFF6FF] rounded-md cursor-pointer"
                          aria-label={`Edit grade for ${g.studentName}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(g)}
                          className="p-1.5 text-[#475569] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md cursor-pointer"
                          aria-label={`Delete grade for ${g.studentName}`}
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
                {editing ? 'Edit grade record' : 'Record grade'}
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
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Student</label>
                <select
                  disabled={Boolean(editing)}
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg disabled:bg-[#F8F9FB]"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Course</label>
                <select
                  disabled={Boolean(editing)}
                  value={form.courseId}
                  onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg disabled:bg-[#F8F9FB]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Assessment title</label>
                  <input
                    required
                    value={form.assessmentTitle}
                    onChange={(e) => setForm({ ...form, assessmentTitle: e.target.value })}
                    placeholder="Midterm Exam"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Type</label>
                  <select
                    value={form.assessmentType}
                    onChange={(e) => setForm({ ...form, assessmentType: e.target.value as AssessmentType })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg capitalize"
                  >
                    {ASSESSMENT_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Score</label>
                  <input
                    type="number"
                    min={0}
                    max={form.maxScore}
                    step={0.5}
                    required
                    value={form.score}
                    onChange={(e) => setForm({ ...form, score: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Max score</label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    required
                    value={form.maxScore}
                    onChange={(e) => setForm({ ...form, maxScore: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div className="px-3 py-2 bg-[#F8F9FB] border border-[#E4E7EC] rounded-lg text-center">
                  <p className="text-[11px] text-[#64748B]">Letter grade</p>
                  <p className="text-sm font-mono font-semibold text-[#1E3A5F]">{previewLetter}</p>
                </div>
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

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Remarks</label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                />
              </div>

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
                  {saving ? 'Saving...' : editing ? 'Save grade' : 'Publish grade'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete grade record?"
        description={`Remove "${deleteTarget?.assessmentTitle || ''}" for ${deleteTarget?.studentName || ''}.`}
        confirmLabel="Delete grade"
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
