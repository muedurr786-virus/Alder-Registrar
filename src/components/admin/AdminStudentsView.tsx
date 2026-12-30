import { useMemo, useRef, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { AvatarImage } from '../AvatarImage';
import { ConfirmModal } from '../ConfirmModal';
import { AttendanceStatusLabel, StudentStatusLabel } from '../StatusText';
import {
  createStudentRecord,
  deleteStudentAndAvatar,
  saveStudentAvatar,
  updateStudentByAdmin,
} from '../../lib/dataService';
import { getFriendlyFirestoreError } from '../../lib/firebase';
import {
  computeAttendanceStats,
  computeGPA,
  DEPARTMENTS,
  downloadCsv,
  generateStudentCode,
  processAvatarFile,
  SEMESTERS,
  type AttendanceRecord,
  type GradeRecord,
  type StudentRecord,
  type StudentStatus,
} from '../../types/models';

interface AdminStudentsViewProps {
  students: StudentRecord[];
  avatars: Record<string, string>;
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  onRefresh: () => Promise<void>;
}

const emptyForm = () => ({
  id: '',
  ownerUid: '',
  studentCode: generateStudentCode('ST'),
  fullName: '',
  email: '',
  phone: '',
  department: DEPARTMENTS[0],
  semester: SEMESTERS[2],
  dateOfBirth: '',
  address: '',
  guardianName: '',
  guardianPhone: '',
  bio: '',
  status: 'active' as StudentStatus,
});

export function AdminStudentsView({
  students,
  avatars,
  attendance,
  grades,
  onRefresh,
}: AdminStudentsViewProps) {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | StudentStatus>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const metricsByStudent = useMemo(() => {
    const map = new Map<string, { gpa: number; gradeCount: number; attRate: number; attCount: number }>();
    for (const s of students) {
      const sGrades = grades.filter((g) => g.studentId === s.id);
      const sAtt = attendance.filter((a) => a.studentId === s.id);
      const stats = computeAttendanceStats(sAtt);
      map.set(s.id, {
        gpa: computeGPA(sGrades),
        gradeCount: sGrades.length,
        attRate: stats.rate,
        attCount: stats.total,
      });
    }
    return map;
  }, [students, attendance, grades]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (deptFilter !== 'all' && s.department !== deptFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q)
      );
    });
  }, [students, search, deptFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (student: StudentRecord) => {
    setEditing(student);
    setForm({
      id: student.id,
      ownerUid: student.ownerUid,
      studentCode: student.studentCode,
      fullName: student.fullName,
      email: student.email,
      phone: student.phone,
      department: student.department,
      semester: student.semester,
      dateOfBirth: student.dateOfBirth,
      address: student.address,
      guardianName: student.guardianName,
      guardianPhone: student.guardianPhone,
      bio: student.bio,
      status: student.status,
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
        await updateStudentByAdmin(editing.id, {
          ownerUid: form.ownerUid,
          studentCode: form.studentCode,
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          department: form.department,
          semester: form.semester,
          dateOfBirth: form.dateOfBirth,
          address: form.address,
          guardianName: form.guardianName,
          guardianPhone: form.guardianPhone,
          bio: form.bio,
          status: form.status,
        });
      } else {
        const newId = `stu_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        await createStudentRecord({
          id: newId,
          ownerUid: form.ownerUid,
          studentCode: form.studentCode,
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          department: form.department,
          semester: form.semester,
          dateOfBirth: form.dateOfBirth,
          address: form.address,
          guardianName: form.guardianName,
          guardianPhone: form.guardianPhone,
          bio: form.bio,
          status: form.status,
        });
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
      await deleteStudentAndAvatar(deleteTarget.id);
      if (selectedStudent?.id === deleteTarget.id) setSelectedStudent(null);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      setError(getFriendlyFirestoreError(err));
    } finally {
      setDeleting(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedStudent) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await processAvatarFile(file);
      await saveStudentAvatar(selectedStudent.id, selectedStudent.ownerUid, dataUrl);
      await onRefresh();
    } catch (err) {
      setError(getFriendlyFirestoreError(err));
    } finally {
      setUploadingPhoto(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleExport = () => {
    downloadCsv(
      'students-roster.csv',
      ['Student ID', 'Full Name', 'Email', 'Department', 'Semester', 'Status', 'Attendance %', 'GPA', 'Phone'],
      filtered.map((s) => {
        const m = metricsByStudent.get(s.id);
        return [
          s.studentCode,
          s.fullName,
          s.email,
          s.department,
          s.semester,
          s.status,
          m && m.attCount > 0 ? m.attRate : '—',
          m && m.gradeCount > 0 ? m.gpa.toFixed(2) : '—',
          s.phone,
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Students</h1>
          <p className="mt-1 text-sm text-[#64748B] tabular-nums">
            {filtered.length} of {students.length} enrolled records
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8F9FB] whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add student
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, email..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          aria-label="Filter by department"
          className="px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
        >
          <option value="all">All departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1 p-1 bg-[#E4E7EC]/60 rounded-lg self-start">
          {(['all', 'active', 'inactive', 'graduated'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap cursor-pointer ${
                statusFilter === st ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB]">
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Student</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">ID</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Department</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Attendance</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">GPA</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Status</th>
                <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-[#334155]">No students match your view</p>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Add a new student record or adjust your search filters.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const m = metricsByStudent.get(s.id);
                  return (
                    <tr key={s.id} className="hover:bg-[#F8F9FB]">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(s)}
                          className="flex items-center gap-3 text-left cursor-pointer group"
                        >
                          <AvatarImage src={avatars[s.id]} name={s.fullName} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#0F172A] group-hover:text-[#1E3A5F] truncate">
                              {s.fullName}
                            </p>
                            <p className="text-xs text-[#64748B] truncate">{s.email}</p>
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[#334155] whitespace-nowrap">
                        {s.studentCode}
                      </td>
                      <td className="py-3 px-4 text-sm text-[#475569] whitespace-nowrap">
                        {s.department}
                      </td>
                      <td className="py-3 px-4 text-sm font-mono tabular-nums text-right text-[#0F172A]">
                        {m && m.attCount > 0 ? `${m.attRate.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-3 px-4 text-sm font-mono tabular-nums text-right text-[#0F172A]">
                        {m && m.gradeCount > 0 ? m.gpa.toFixed(2) : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <StudentStatusLabel status={s.status} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-1.5 text-[#475569] hover:text-[#1E3A5F] hover:bg-[#EFF6FF] rounded-md cursor-pointer"
                            aria-label={`Edit ${s.fullName}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            className="p-1.5 text-[#475569] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md cursor-pointer"
                            aria-label={`Delete ${s.fullName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student Detail Drawer */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40">
          <div className="w-full max-w-lg bg-white h-full overflow-y-auto border-l border-[#E4E7EC] p-6 flex flex-col gap-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E4E7EC]">
              <div className="flex items-center gap-4">
                <AvatarImage src={avatars[selectedStudent.id]} name={selectedStudent.fullName} size="lg" />
                <div>
                  <h2 className="text-lg font-semibold text-[#0F172A]">{selectedStudent.fullName}</h2>
                  <p className="text-xs font-mono text-[#64748B]">
                    {selectedStudent.studentCode} · <StudentStatusLabel status={selectedStudent.status} />
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
                aria-label="Close student drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1E3A5F] text-white rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadingPhoto ? 'Uploading...' : 'Update photo'}
              </button>
              <button
                type="button"
                onClick={() => openEdit(selectedStudent)}
                className="px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-lg cursor-pointer"
              >
                Edit record
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-[#64748B]">Email</dt>
                <dd className="text-[#0F172A] break-all">{selectedStudent.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Phone</dt>
                <dd className="text-[#0F172A] font-mono tabular-nums">{selectedStudent.phone || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Department</dt>
                <dd className="text-[#0F172A]">{selectedStudent.department}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Semester</dt>
                <dd className="text-[#0F172A]">{selectedStudent.semester}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Date of birth</dt>
                <dd className="text-[#0F172A] font-mono">{selectedStudent.dateOfBirth || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B]">Guardian</dt>
                <dd className="text-[#0F172A]">{selectedStudent.guardianName || '—'}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[#64748B]">Address</dt>
                <dd className="text-[#0F172A]">{selectedStudent.address || '—'}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[#64748B]">Academic bio</dt>
                <dd className="text-[#475569]">{selectedStudent.bio || '—'}</dd>
              </div>
            </dl>

            <div className="border-t border-[#E4E7EC] pt-4">
              <h3 className="text-sm font-semibold text-[#0F172A] mb-3">Recent attendance</h3>
              <div className="divide-y divide-[#F1F5F9]">
                {attendance.filter((a) => a.studentId === selectedStudent.id).slice(0, 5).map((a) => (
                  <div key={a.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="font-mono text-[#475569]">
                      {a.date} · {a.courseCode}
                    </span>
                    <AttendanceStatusLabel status={a.status} />
                  </div>
                ))}
                {attendance.filter((a) => a.studentId === selectedStudent.id).length === 0 && (
                  <p className="text-xs text-[#64748B]">No attendance entries logged yet.</p>
                )}
              </div>
            </div>

            <div className="border-t border-[#E4E7EC] pt-4">
              <h3 className="text-sm font-semibold text-[#0F172A] mb-3">Recorded grades</h3>
              <div className="divide-y divide-[#F1F5F9]">
                {grades.filter((g) => g.studentId === selectedStudent.id).slice(0, 6).map((g) => (
                  <div key={g.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono text-[#64748B] mr-2">{g.courseCode}</span>
                      <span className="text-[#0F172A]">{g.assessmentTitle}</span>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-[#1E3A5F]">
                      {g.score}/{g.maxScore} ({g.letterGrade})
                    </span>
                  </div>
                ))}
                {grades.filter((g) => g.studentId === selectedStudent.id).length === 0 && (
                  <p className="text-xs text-[#64748B]">No grade entries recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-2xl bg-white border border-[#E4E7EC] rounded-xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-[#0F172A]">
                {editing ? 'Edit student record' : 'Add new student'}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Full name</label>
                  <input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Student ID</label>
                  <input
                    required
                    value={form.studentCode}
                    onChange={(e) => setForm({ ...form, studentCode: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Phone</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="graduated">Graduated</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Date of birth</label>
                  <input
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Linked Auth UID (optional)</label>
                  <input
                    value={form.ownerUid}
                    onChange={(e) => setForm({ ...form, ownerUid: e.target.value })}
                    placeholder="Leave blank if unenrolled"
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Guardian name</label>
                  <input
                    value={form.guardianName}
                    onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">Guardian phone</label>
                  <input
                    value={form.guardianPhone}
                    onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Address</label>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Bio</label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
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
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Create student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.fullName || 'student'}?`}
        description="This permanently removes the student profile and uploaded photo from the registrar database."
        confirmLabel="Delete student"
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
