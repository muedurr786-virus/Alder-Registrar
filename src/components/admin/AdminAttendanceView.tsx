import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Trash2 } from 'lucide-react';
import { AvatarImage } from '../AvatarImage';
import { AttendanceStatusLabel } from '../StatusText';
import { deleteAttendanceRecord, saveAttendanceRollCall } from '../../lib/dataService';
import { getFriendlyFirestoreError } from '../../lib/firebase';
import {
  downloadCsv,
  formatDateISO,
  type AttendanceRecord,
  type AttendanceStatus,
  type CourseRecord,
  type StudentRecord,
} from '../../types/models';

interface AdminAttendanceViewProps {
  students: StudentRecord[];
  avatars: Record<string, string>;
  courses: CourseRecord[];
  attendance: AttendanceRecord[];
  adminEmail: string;
  onRefresh: () => Promise<void>;
}

export function AdminAttendanceView({
  students,
  avatars,
  courses,
  attendance,
  adminEmail,
  onRefresh,
}: AdminAttendanceViewProps) {
  const [mode, setMode] = useState<'rollcall' | 'history'>('rollcall');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || '');
  const [selectedDate, setSelectedDate] = useState<string>(() => formatDateISO());
  const [draft, setDraft] = useState<Record<string, { status: AttendanceStatus; note: string }>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | AttendanceStatus>('all');

  useEffect(() => {
    if (!selectedCourseId && courses[0]) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  const existingMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendance) {
      if (r.courseId === selectedCourseId && r.date === selectedDate) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [attendance, selectedCourseId, selectedDate]);

  useEffect(() => {
    const next: Record<string, { status: AttendanceStatus; note: string }> = {};
    for (const s of students) {
      const ex = existingMap.get(s.id);
      next[s.id] = {
        status: ex?.status || 'present',
        note: ex?.note || '',
      };
    }
    setDraft(next);
  }, [students, existingMap]);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);

  const handleSaveRollCall = async () => {
    if (!selectedCourse || students.length === 0) return;
    setSaving(true);
    setMessage(null);
    try {
      await saveAttendanceRollCall(
        students.map((s) => ({
          student: s,
          course: selectedCourse,
          date: selectedDate,
          status: draft[s.id]?.status || 'present',
          note: draft[s.id]?.note || '',
          markedBy: adminEmail,
          existingId: existingMap.get(s.id)?.id,
        }))
      );
      await onRefresh();
      setMessage({
        type: 'ok',
        text: `Saved attendance for ${selectedCourse.code} on ${selectedDate} (${students.length} students).`,
      });
    } catch (err) {
      setMessage({ type: 'err', text: getFriendlyFirestoreError(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    setMessage(null);
    try {
      await deleteAttendanceRecord(id);
      await onRefresh();
    } catch (err) {
      setMessage({ type: 'err', text: getFriendlyFirestoreError(err) });
    }
  };

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'all') return attendance;
    return attendance.filter((a) => a.status === historyFilter);
  }, [attendance, historyFilter]);

  const handleExport = () => {
    downloadCsv(
      'attendance-log.csv',
      ['Date', 'Course Code', 'Course Title', 'Student', 'Status', 'Note', 'Marked By'],
      filteredHistory.map((r) => [r.date, r.courseCode, r.courseTitle, r.studentName, r.status, r.note, r.markedBy])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Attendance</h1>
          <p className="mt-1 text-sm text-[#64748B]">Mark daily roll calls or review the complete attendance log.</p>
        </div>

        <div className="flex items-center gap-2 self-start">
          <div className="flex items-center gap-1 p-1 bg-[#E4E7EC]/60 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('rollcall')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                mode === 'rollcall' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Daily roll call
            </button>
            <button
              type="button"
              onClick={() => setMode('history')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                mode === 'history' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Log ({attendance.length})
            </button>
          </div>
          {mode === 'history' && (
            <button
              type="button"
              onClick={handleExport}
              disabled={filteredHistory.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8F9FB] cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          )}
        </div>
      </div>

      {message && (
        <div
          role="status"
          className={`p-3.5 rounded-lg text-sm border flex items-center gap-2 ${
            message.type === 'ok'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {message.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          {message.text}
        </div>
      )}

      {mode === 'rollcall' ? (
        <div className="space-y-4">
          <div className="bg-white border border-[#E4E7EC] rounded-xl p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row gap-4 flex-1">
              <div className="flex-1 max-w-xs">
                <label className="block text-xs font-medium text-[#334155] mb-1">Course</label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                >
                  {courses.length === 0 && <option value="">No courses available</option>}
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#334155] mb-1">Session date</label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-2 text-sm font-mono bg-white border border-[#CBD5E1] rounded-lg"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={saving || !selectedCourse || students.length === 0}
              onClick={() => void handleSaveRollCall()}
              className="px-5 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {saving ? 'Saving roll call...' : 'Save roll call'}
            </button>
          </div>

          <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB]">
                    <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Student</th>
                    <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Status</th>
                    <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Note (optional)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {students.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-12 text-center text-sm text-[#64748B]">
                        Add students and courses before taking daily attendance.
                      </td>
                    </tr>
                  ) : (
                    students.map((s) => {
                      const entry = draft[s.id] || { status: 'present' as AttendanceStatus, note: '' };
                      return (
                        <tr key={s.id} className="hover:bg-[#F8F9FB]">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <AvatarImage src={avatars[s.id]} name={s.fullName} size="sm" />
                              <div>
                                <p className="text-sm font-medium text-[#0F172A]">{s.fullName}</p>
                                <p className="text-xs font-mono text-[#64748B]">{s.studentCode}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
                              {(['present', 'late', 'absent', 'excused'] as AttendanceStatus[]).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      [s.id]: { ...entry, status: st },
                                    }))
                                  }
                                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                                    entry.status === st
                                      ? st === 'present'
                                        ? 'bg-[#15803D] text-white'
                                        : st === 'late'
                                          ? 'bg-[#B45309] text-white'
                                          : st === 'absent'
                                            ? 'bg-[#B91C1C] text-white'
                                            : 'bg-[#475569] text-white'
                                      : 'text-[#475569] hover:text-[#0F172A]'
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              value={entry.note}
                              maxLength={240}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [s.id]: { ...entry, note: e.target.value },
                                }))
                              }
                              placeholder="Optional remark..."
                              className="w-full max-w-xs px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#1E3A5F]"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-1 p-1 bg-[#E4E7EC]/60 rounded-lg self-start w-fit">
            {(['all', 'present', 'late', 'absent', 'excused'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setHistoryFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                  historyFilter === st ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB]">
                    <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Date</th>
                    <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Student</th>
                    <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Course</th>
                    <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Status</th>
                    <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Note</th>
                    <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredHistory.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-sm text-[#64748B]">
                        No attendance entries match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredHistory.map((r) => (
                      <tr key={r.id} className="hover:bg-[#F8F9FB]">
                        <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                          {r.date}
                        </td>
                        <td className="py-3 px-4 text-sm font-medium text-[#0F172A] whitespace-nowrap">
                          {r.studentName}
                        </td>
                        <td className="py-3 px-4 text-sm text-[#475569] whitespace-nowrap">
                          <span className="font-mono text-xs text-[#64748B] mr-1.5">{r.courseCode}</span>
                          {r.courseTitle}
                        </td>
                        <td className="py-3 px-4">
                          <AttendanceStatusLabel status={r.status} />
                        </td>
                        <td className="py-3 px-4 text-xs text-[#64748B] max-w-[200px] truncate">{r.note || '—'}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => void handleDeleteEntry(r.id)}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md cursor-pointer"
                            aria-label="Delete attendance entry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
