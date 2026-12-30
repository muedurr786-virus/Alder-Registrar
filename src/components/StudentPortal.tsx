import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck,
  Download,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AvatarImage } from './AvatarImage';
import { ConfirmModal } from './ConfirmModal';
import { AttendanceStatusLabel, StudentStatusLabel } from './StatusText';
import {
  fetchActiveCourses,
  fetchAttendanceForOwner,
  fetchAvatar,
  fetchGradesForOwner,
  removeStudentAvatar,
  saveStudentAvatar,
  updateStudentSelfProfile,
} from '../lib/dataService';
import { getFriendlyFirestoreError } from '../lib/firebase';
import {
  computeAttendanceStats,
  computeGPA,
  DEPARTMENTS,
  downloadCsv,
  processAvatarFile,
  SEMESTERS,
  type AttendanceRecord,
  type CourseRecord,
  type GradeRecord,
  type StudentRecord,
} from '../types/models';

type StudentTab = 'dashboard' | 'attendance' | 'grades' | 'profile';

interface StudentPortalProps {
  student: StudentRecord;
  isAdmin: boolean;
  onOpenAdmin: () => void;
  onStudentUpdated: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function StudentPortal({
  student,
  isAdmin,
  onOpenAdmin,
  onStudentUpdated,
  onSignOut,
}: StudentPortalProps) {
  const [tab, setTab] = useState<StudentTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Filters
  const [attendanceFilter, setAttendanceFilter] = useState<'all' | 'present' | 'late' | 'absent' | 'excused'>('all');
  const [gradeCourseFilter, setGradeCourseFilter] = useState<string>('all');

  // Profile editing state
  const [form, setForm] = useState({
    fullName: student.fullName,
    phone: student.phone,
    department: student.department,
    semester: student.semester,
    dateOfBirth: student.dateOfBirth,
    address: student.address,
    guardianName: student.guardianName,
    guardianPhone: student.guardianPhone,
    bio: student.bio,
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [clearDetailsOpen, setClearDetailsOpen] = useState(false);
  const [clearingDetails, setClearingDetails] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm({
      fullName: student.fullName,
      phone: student.phone,
      department: student.department,
      semester: student.semester,
      dateOfBirth: student.dateOfBirth,
      address: student.address,
      guardianName: student.guardianName,
      guardianPhone: student.guardianPhone,
      bio: student.bio,
    });
  }, [student]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoadingData(true);
      setDataError(null);
      try {
        const [att, grd, crs, avt] = await Promise.all([
          fetchAttendanceForOwner(student.ownerUid),
          fetchGradesForOwner(student.ownerUid),
          fetchActiveCourses(),
          fetchAvatar(student.id),
        ]);
        if (!cancelled) {
          setAttendance(att);
          setGrades(grd);
          setCourses(crs);
          setAvatarUrl(avt);
        }
      } catch (err) {
        if (!cancelled) {
          setDataError(getFriendlyFirestoreError(err));
        }
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [student.id, student.ownerUid]);

  const attStats = useMemo(() => computeAttendanceStats(attendance), [attendance]);
  const gpa = useMemo(() => computeGPA(grades), [grades]);

  const filteredAttendance = useMemo(() => {
    if (attendanceFilter === 'all') return attendance;
    return attendance.filter((a) => a.status === attendanceFilter);
  }, [attendance, attendanceFilter]);

  const uniqueGradeCourses = useMemo(() => {
    const map = new Map<string, string>();
    grades.forEach((g) => map.set(g.courseCode, g.courseTitle));
    return Array.from(map.entries());
  }, [grades]);

  const filteredGrades = useMemo(() => {
    if (gradeCourseFilter === 'all') return grades;
    return grades.filter((g) => g.courseCode === gradeCourseFilter);
  }, [grades, gradeCourseFilter]);

  const gradeChartData = useMemo(() => {
    const grouped = new Map<string, { code: string; totalPct: number; count: number }>();
    for (const g of grades) {
      const pct = g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0;
      const cur = grouped.get(g.courseCode) || { code: g.courseCode, totalPct: 0, count: 0 };
      cur.totalPct += pct;
      cur.count += 1;
      grouped.set(g.courseCode, cur);
    }
    return Array.from(grouped.values()).map((entry) => ({
      course: entry.code,
      average: Math.round(entry.totalPct / entry.count),
    }));
  }, [grades]);

  const avgScore = useMemo(() => {
    if (grades.length === 0) return 0;
    const sum = grades.reduce((acc, g) => acc + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0);
    return Math.round((sum / grades.length) * 10) / 10;
  }, [grades]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.fullName.trim().length < 2) {
      setProfileMessage({ type: 'err', text: 'Full name must be at least 2 characters.' });
      return;
    }
    setSavingProfile(true);
    setProfileMessage(null);
    try {
      await updateStudentSelfProfile(student.id, form);
      await onStudentUpdated();
      setProfileMessage({ type: 'ok', text: 'Your profile details have been saved.' });
    } catch (err) {
      setProfileMessage({ type: 'err', text: getFriendlyFirestoreError(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setProfileMessage(null);
    try {
      const dataUrl = await processAvatarFile(file);
      await saveStudentAvatar(student.id, student.ownerUid, dataUrl);
      setAvatarUrl(dataUrl);
      await onStudentUpdated();
      setProfileMessage({ type: 'ok', text: 'Profile picture updated.' });
    } catch (err) {
      setProfileMessage({ type: 'err', text: getFriendlyFirestoreError(err) });
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    setProfileMessage(null);
    try {
      await removeStudentAvatar(student.id);
      setAvatarUrl(null);
      await onStudentUpdated();
      setProfileMessage({ type: 'ok', text: 'Profile picture removed.' });
    } catch (err) {
      setProfileMessage({ type: 'err', text: getFriendlyFirestoreError(err) });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleClearProfileDetails = async () => {
    setClearingDetails(true);
    setProfileMessage(null);
    try {
      const cleared = {
        fullName: student.fullName,
        department: student.department,
        semester: student.semester,
        phone: '',
        dateOfBirth: '',
        address: '',
        guardianName: '',
        guardianPhone: '',
        bio: '',
      };
      await updateStudentSelfProfile(student.id, cleared);
      setForm(cleared);
      await onStudentUpdated();
      setClearDetailsOpen(false);
      setProfileMessage({
        type: 'ok',
        text: 'Your personal details have been deleted. Your Student ID remains assigned.',
      });
    } catch (err) {
      setProfileMessage({ type: 'err', text: getFriendlyFirestoreError(err) });
      setClearDetailsOpen(false);
    } finally {
      setClearingDetails(false);
    }
  };

  const handleExportGrades = () => {
    downloadCsv(
      `${student.studentCode}-grade-report.csv`,
      ['Course Code', 'Course Title', 'Assessment', 'Type', 'Score', 'Max Score', 'Letter Grade', 'Semester', 'Remarks'],
      filteredGrades.map((g) => [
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

  const navItems: { id: StudentTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'grades', label: 'Grades', icon: GraduationCap },
    { id: 'profile', label: 'Profile', icon: UserRound },
  ];

  const tabTitles: Record<StudentTab, string> = {
    dashboard: 'Dashboard',
    attendance: 'Attendance History',
    grades: 'Grade Report',
    profile: 'My Profile',
  };

  return (
    <div className="min-h-screen flex bg-[#F8F9FB]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-[#E4E7EC] shrink-0 no-print">
        <div className="px-6 h-16 flex items-center border-b border-[#E4E7EC]">
          <span className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            Alder Registrar
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Student portal navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1E3A5F] text-white'
                    : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}

          {isAdmin && (
            <div className="pt-4 mt-4 border-t border-[#E4E7EC]">
              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-[#1E3A5F] hover:bg-[#EFF6FF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                Admin Console
              </button>
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-[#E4E7EC]">
          <div className="flex items-center gap-3 mb-3">
            <AvatarImage src={avatarUrl} name={student.fullName} size="md" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#0F172A] truncate">{student.fullName}</p>
              <p className="text-xs font-mono text-[#64748B] truncate">{student.studentCode}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0F172A]/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 bg-white h-full flex flex-col border-r border-[#E4E7EC] z-50">
            <div className="px-5 h-16 flex items-center justify-between border-b border-[#E4E7EC]">
              <span className="text-base font-bold text-[#0F172A]">Alder Registrar</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-[#475569]"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-[#1E3A5F] text-white' : 'text-[#475569]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAdmin();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-[#1E3A5F] mt-3 border-t border-[#E4E7EC] pt-4"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin Console
                </button>
              )}
            </nav>
            <div className="p-4 border-t border-[#E4E7EC]">
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#475569]"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E4E7EC] px-4 sm:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-[#475569] hover:text-[#0F172A] rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-[#64748B] truncate">
              Student Portal <span className="mx-1.5 text-[#CBD5E1]">/</span>{' '}
              <span className="font-medium text-[#0F172A]">{tabTitles[tab]}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {tab === 'grades' && (
              <>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-lg hover:bg-[#F8F9FB] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={handleExportGrades}
                  disabled={filteredGrades.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export CSV
                </button>
              </>
            )}
            {tab === 'dashboard' && (
              <button
                type="button"
                onClick={() => setTab('profile')}
                className="px-3.5 py-1.5 text-xs font-medium text-[#334155] border border-[#CBD5E1] rounded-lg hover:bg-[#F8F9FB] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Edit profile
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1200px] w-full mx-auto">
          {dataError && (
            <div className="mb-6 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]" role="alert">
              {dataError}
            </div>
          )}

          {/* ---- DASHBOARD TAB ---- */}
          {tab === 'dashboard' && (
            <div className="space-y-8">
              <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E4E7EC]">
                <div className="flex items-center gap-4">
                  <AvatarImage src={avatarUrl} name={student.fullName} size="lg" />
                  <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
                      {student.fullName}
                    </h1>
                    <p className="mt-0.5 text-sm text-[#64748B]">
                      <span className="font-mono">{student.studentCode}</span>
                      <span className="mx-2" aria-hidden="true">·</span>
                      {student.department}
                      <span className="mx-2" aria-hidden="true">·</span>
                      {student.semester}
                      <span className="mx-2" aria-hidden="true">·</span>
                      <StudentStatusLabel status={student.status} />
                    </p>
                  </div>
                </div>
              </section>

              {/* Key Academic Metrics */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#64748B]">Attendance rate</p>
                  <p className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
                    {attendance.length === 0 ? '—' : `${attStats.rate.toFixed(1)}%`}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                    {attStats.present + attStats.late + attStats.excused} of {attStats.total} sessions
                  </p>
                </div>

                <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#64748B]">Cumulative GPA</p>
                  <p className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
                    {grades.length === 0 ? '—' : gpa.toFixed(2)}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">4.0 scale</p>
                </div>

                <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#64748B]">Mean score</p>
                  <p className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
                    {grades.length === 0 ? '—' : `${avgScore}%`}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                    {grades.length} graded items
                  </p>
                </div>

                <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#64748B]">Active courses</p>
                  <p className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
                    {courses.length}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">{student.semester}</p>
                </div>
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Course Performance Chart */}
                <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="text-base font-semibold text-[#0F172A]">Course average scores</h2>
                      <p className="text-xs text-[#64748B]">Percentage average across recorded assessments</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('grades')}
                      className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                    >
                      View full report
                    </button>
                  </div>
                  {gradeChartData.length === 0 ? (
                    <div className="h-56 flex flex-col items-center justify-center text-center px-6">
                      <p className="text-sm font-medium text-[#334155]">No grades recorded yet</p>
                      <p className="mt-1 text-xs text-[#64748B]">
                        Scores published by the registrar office will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={gradeChartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                          <XAxis dataKey="course" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                          <Tooltip
                            formatter={(val) => [`${val ?? 0}%`, 'Average']}
                            contentStyle={{ borderColor: '#E4E7EC', borderRadius: '8px', fontSize: '12px' }}
                          />
                          <Bar dataKey="average" fill="#1E3A5F" radius={[4, 4, 0, 0]} maxBarSize={44} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Recent Attendance List */}
                <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-semibold text-[#0F172A]">Recent attendance</h2>
                    <button
                      type="button"
                      onClick={() => setTab('attendance')}
                      className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {loadingData ? (
                    <div className="space-y-3 py-4">
                      <div className="h-9 bg-[#F1F5F9] rounded animate-pulse" />
                      <div className="h-9 bg-[#F1F5F9] rounded animate-pulse" />
                      <div className="h-9 bg-[#F1F5F9] rounded animate-pulse" />
                    </div>
                  ) : attendance.length === 0 ? (
                    <div className="py-12 text-center">
                      <p className="text-sm font-medium text-[#334155]">No attendance entries yet</p>
                      <p className="mt-1 text-xs text-[#64748B]">
                        Daily roll calls logged by your instructor will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F1F5F9]">
                      {attendance.slice(0, 6).map((item) => (
                        <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#0F172A] truncate">
                              {item.courseCode} · {item.courseTitle}
                            </p>
                            <p className="text-xs font-mono text-[#64748B] tabular-nums">{item.date}</p>
                          </div>
                          <AttendanceStatusLabel status={item.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}

          {/* ---- ATTENDANCE TAB ---- */}
          {tab === 'attendance' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Attendance History</h1>
                  <p className="mt-1 text-sm text-[#64748B] tabular-nums">
                    {attStats.present} present · {attStats.late} late · {attStats.absent} absent · {attStats.excused} excused
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#E4E7EC]/60 rounded-lg self-start">
                  {(['all', 'present', 'late', 'absent', 'excused'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setAttendanceFilter(status)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                        attendanceFilter === status
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB]">
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Date</th>
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Course</th>
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Status</th>
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {loadingData ? (
                        <tr>
                          <td colSpan={4} className="py-8 px-4 text-sm text-[#64748B] text-center">
                            Loading attendance records...
                          </td>
                        </tr>
                      ) : filteredAttendance.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-12 px-4 text-center">
                            <p className="text-sm font-medium text-[#334155]">No attendance records found</p>
                            <p className="mt-1 text-xs text-[#64748B]">
                              Entries matching your filter will appear once recorded by an administrator.
                            </p>
                          </td>
                        </tr>
                      ) : (
                        filteredAttendance.map((row) => (
                          <tr key={row.id} className="hover:bg-[#F8F9FB]">
                            <td className="py-3 px-4 text-sm font-mono tabular-nums text-[#0F172A] whitespace-nowrap">
                              {row.date}
                            </td>
                            <td className="py-3 px-4 text-sm text-[#0F172A]">
                              <span className="font-mono text-xs text-[#64748B] mr-2">{row.courseCode}</span>
                              {row.courseTitle}
                            </td>
                            <td className="py-3 px-4">
                              <AttendanceStatusLabel status={row.status} />
                            </td>
                            <td className="py-3 px-4 text-sm text-[#64748B]">
                              {row.note || '—'}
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

          {/* ---- GRADES TAB ---- */}
          {tab === 'grades' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Grade Report</h1>
                  <p className="mt-1 text-sm text-[#64748B] tabular-nums">
                    {student.fullName} · <span className="font-mono">{student.studentCode}</span> · Cumulative GPA{' '}
                    <span className="font-mono font-medium text-[#0F172A]">
                      {grades.length === 0 ? '—' : gpa.toFixed(2)}
                    </span>
                  </p>
                </div>

                {uniqueGradeCourses.length > 0 && (
                  <div className="no-print">
                    <label htmlFor="stu-grade-course-filter" className="sr-only">
                      Filter by course
                    </label>
                    <select
                      id="stu-grade-course-filter"
                      value={gradeCourseFilter}
                      onChange={(e) => setGradeCourseFilter(e.target.value)}
                      className="px-3 py-2 text-xs font-medium bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                    >
                      <option value="all">All courses</option>
                      {uniqueGradeCourses.map(([code, title]) => (
                        <option key={code} value={code}>
                          {code} — {title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4E7EC] bg-[#F8F9FB]">
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Course</th>
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Assessment</th>
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Type</th>
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Score</th>
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Percent</th>
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B] text-right">Grade</th>
                        <th className="py-3 px-4 text-xs font-medium text-[#64748B]">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {loadingData ? (
                        <tr>
                          <td colSpan={7} className="py-8 px-4 text-sm text-[#64748B] text-center">
                            Loading grade report...
                          </td>
                        </tr>
                      ) : filteredGrades.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 px-4 text-center">
                            <p className="text-sm font-medium text-[#334155]">No grades published yet</p>
                            <p className="mt-1 text-xs text-[#64748B]">
                              Completed exams, assignments, and labs will appear here once graded.
                            </p>
                          </td>
                        </tr>
                      ) : (
                        filteredGrades.map((g) => {
                          const pct = g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0;
                          return (
                            <tr key={g.id} className="hover:bg-[#F8F9FB]">
                              <td className="py-3 px-4 text-sm text-[#0F172A] whitespace-nowrap">
                                <span className="font-mono text-xs text-[#64748B] mr-2">{g.courseCode}</span>
                                {g.courseTitle}
                              </td>
                              <td className="py-3 px-4 text-sm font-medium text-[#0F172A]">{g.assessmentTitle}</td>
                              <td className="py-3 px-4 text-xs text-[#64748B] capitalize">{g.assessmentType}</td>
                              <td className="py-3 px-4 text-sm font-mono tabular-nums text-right text-[#0F172A] whitespace-nowrap">
                                {g.score} / {g.maxScore}
                              </td>
                              <td className="py-3 px-4 text-sm font-mono tabular-nums text-right text-[#475569]">
                                {pct}%
                              </td>
                              <td className="py-3 px-4 text-sm font-mono font-semibold text-right text-[#1E3A5F]">
                                {g.letterGrade}
                              </td>
                              <td className="py-3 px-4 text-xs text-[#64748B] max-w-[220px] truncate">
                                {g.remarks || '—'}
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
          )}

          {/* ---- PROFILE TAB ---- */}
          {tab === 'profile' && (
            <div className="space-y-8 max-w-3xl">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">My Profile</h1>
                <p className="mt-1 text-sm text-[#64748B]">
                  Edit or delete your profile picture and personal details. Student IDs can only be created or deleted by an administrator.
                </p>
              </div>

              {profileMessage && (
                <div
                  role="status"
                  className={`p-3.5 rounded-lg text-sm border ${
                    profileMessage.type === 'ok'
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                  }`}
                >
                  {profileMessage.text}
                </div>
              )}

              {/* Profile Picture Section */}
              <section className="bg-white border border-[#E4E7EC] rounded-xl p-6">
                <h2 className="text-base font-semibold text-[#0F172A] mb-4">Profile picture</h2>
                <div className="flex flex-col sm:flex-row sm:items-center gap-6">
                  <AvatarImage src={avatarUrl} name={student.fullName} size="xl" />
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleAvatarChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingAvatar}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Upload className="w-4 h-4" aria-hidden="true" />
                        {uploadingAvatar ? 'Uploading...' : 'Upload new photo'}
                      </button>
                      {avatarUrl && (
                        <button
                          type="button"
                          disabled={uploadingAvatar}
                          onClick={handleRemoveAvatar}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                          Delete photo
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B]">
                      JPEG, PNG, or WebP. Automatically cropped to a crisp square thumbnail for fast loading.
                    </p>
                  </div>
                </div>
              </section>

              {/* Edit Personal Details Form */}
              <section className="bg-white border border-[#E4E7EC] rounded-xl p-6">
                <h2 className="text-base font-semibold text-[#0F172A] mb-5">Personal details</h2>
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prof-code" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Student ID
                      </label>
                      <input
                        id="prof-code"
                        type="text"
                        disabled
                        value={student.studentCode}
                        className="w-full px-3 py-2 text-sm font-mono bg-[#F8F9FB] text-[#64748B] border border-[#E4E7EC] rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-email" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Account email
                      </label>
                      <input
                        id="prof-email"
                        type="email"
                        disabled
                        value={student.email}
                        className="w-full px-3 py-2 text-sm bg-[#F8F9FB] text-[#64748B] border border-[#E4E7EC] rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prof-name" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Full name
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        required
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-phone" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Phone number
                      </label>
                      <input
                        id="prof-phone"
                        type="tel"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prof-dept" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Department
                      </label>
                      <select
                        id="prof-dept"
                        value={form.department}
                        onChange={(e) => setForm({ ...form, department: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="prof-sem" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Semester
                      </label>
                      <select
                        id="prof-sem"
                        value={form.semester}
                        onChange={(e) => setForm({ ...form, semester: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      >
                        {SEMESTERS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prof-dob" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Date of birth
                      </label>
                      <input
                        id="prof-dob"
                        type="date"
                        value={form.dateOfBirth}
                        onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-address" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Address
                      </label>
                      <input
                        id="prof-address"
                        type="text"
                        value={form.address}
                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="prof-gname" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Guardian name
                      </label>
                      <input
                        id="prof-gname"
                        type="text"
                        value={form.guardianName}
                        onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-gphone" className="block text-xs font-medium text-[#334155] mb-1.5">
                        Guardian phone
                      </label>
                      <input
                        id="prof-gphone"
                        type="tel"
                        value={form.guardianPhone}
                        onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="prof-bio" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Academic bio
                    </label>
                    <textarea
                      id="prof-bio"
                      rows={3}
                      maxLength={500}
                      value={form.bio}
                      onChange={(e) => setForm({ ...form, bio: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                    />
                  </div>

                  <div className="pt-3 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-[#F1F5F9]">
                    <button
                      type="button"
                      disabled={savingProfile || clearingDetails}
                      onClick={() => setClearDetailsOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] rounded-lg hover:bg-[#FEE2E2] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      Delete details
                    </button>
                    <button
                      type="submit"
                      disabled={savingProfile || clearingDetails}
                      className="px-5 py-2.5 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {savingProfile ? 'Saving changes...' : 'Save profile details'}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}
        </main>
      </div>

      <ConfirmModal
        open={clearDetailsOpen}
        title="Delete your personal details?"
        description="This clears your phone number, date of birth, address, guardian contact, and academic bio. Your admin-assigned Student ID and account enrollment will remain intact."
        confirmLabel="Delete details"
        busy={clearingDetails}
        onConfirm={() => void handleClearProfileDetails()}
        onCancel={() => setClearDetailsOpen(false)}
      />
    </div>
  );
}
