import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Code2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AvatarImage } from './AvatarImage';
import { AdminAttendanceView } from './admin/AdminAttendanceView';
import { AdminCoursesView } from './admin/AdminCoursesView';
import { AdminGradesView } from './admin/AdminGradesView';
import { AdminStudentsView } from './admin/AdminStudentsView';
import { DjangoBackendView } from './admin/DjangoBackendView';
import {
  checkSeeded,
  fetchAllAttendance,
  fetchAllCourses,
  fetchAllGrades,
  fetchAllStudents,
  fetchAvatar,
  seedSampleCohort,
} from '../lib/dataService';
import { getFriendlyFirestoreError } from '../lib/firebase';
import {
  ASSET_IMAGES,
  computeAttendanceStats,
  computeGPA,
  type AttendanceRecord,
  type CourseRecord,
  type GradeRecord,
  type StudentRecord,
} from '../types/models';

type AdminTab = 'overview' | 'students' | 'courses' | 'attendance' | 'grades' | 'django';

interface AdminConsoleProps {
  adminEmail: string;
  adminName: string;
  onSwitchToStudentView: () => void;
  onSignOut: () => Promise<void>;
}

export function AdminConsole({
  adminEmail,
  adminName,
  onSwitchToStudentView,
  onSignOut,
}: AdminConsoleProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [avatars, setAvatars] = useState<Record<string, string>>({});
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [alreadySeeded, setAlreadySeeded] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stu, crs, att, grd, seeded] = await Promise.all([
        fetchAllStudents(),
        fetchAllCourses(),
        fetchAllAttendance(),
        fetchAllGrades(),
        checkSeeded(),
      ]);
      setStudents(stu);
      setCourses(crs);
      setAttendance(att);
      setGrades(grd);
      setAlreadySeeded(seeded);

      // Load avatars only for students that have custom photos (quota efficient)
      const avatarEntries = await Promise.all(
        stu
          .filter((s) => s.hasCustomAvatar)
          .slice(0, 40)
          .map(async (s) => {
            const url = await fetchAvatar(s.id);
            return [s.id, url] as const;
          })
      );
      const map: Record<string, string> = {};
      for (const [id, url] of avatarEntries) {
        if (url) map[id] = url;
      }
      setAvatars(map);
    } catch (err) {
      setError(getFriendlyFirestoreError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSeed = async () => {
    setSeeding(true);
    setError(null);
    try {
      await seedSampleCohort(adminEmail);
      await loadAll();
    } catch (err) {
      setError(getFriendlyFirestoreError(err));
    } finally {
      setSeeding(false);
    }
  };

  const attStats = useMemo(() => computeAttendanceStats(attendance), [attendance]);
  const meanGpa = useMemo(() => computeGPA(grades), [grades]);

  const attendancePieData = useMemo(
    () => [
      { name: 'Present', value: attStats.present, color: '#15803D' },
      { name: 'Late', value: attStats.late, color: '#B45309' },
      { name: 'Absent', value: attStats.absent, color: '#B91C1C' },
      { name: 'Excused', value: attStats.excused, color: '#64748B' },
    ].filter((d) => d.value > 0),
    [attStats]
  );

  const gradeDistribution = useMemo(() => {
    const buckets: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    for (const g of grades) {
      const lead = g.letterGrade[0];
      if (lead in buckets) buckets[lead] += 1;
    }
    return Object.entries(buckets).map(([grade, count]) => ({ grade, count }));
  }, [grades]);

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'grades', label: 'Grades', icon: GraduationCap },
    { id: 'django', label: 'Django Backend', icon: Code2 },
  ];

  const titles: Record<AdminTab, string> = {
    overview: 'Overview',
    students: 'Students',
    courses: 'Courses',
    attendance: 'Attendance',
    grades: 'Grade Reporting',
    django: 'Python Django Backend',
  };

  return (
    <div className="min-h-screen flex bg-[#F8F9FB]">
      {/* Distinct Dark-Slate Admin Console Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#0F172A] text-[#E2E8F0] shrink-0">
        <div className="px-6 h-16 flex items-center border-b border-white/10">
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
            Alder Admin
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Admin console navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-white/15 text-white' : 'text-[#94A3B8] hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-white/10">
            <button
              type="button"
              onClick={onSwitchToStudentView}
              className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-[#CBD5E1] hover:bg-white/8 hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              My Student View
            </button>
          </div>
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 mb-3">
            <AvatarImage src={ASSET_IMAGES.avatarAdmin} name={adminName} size="md" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{adminName}</p>
              <p className="text-xs text-[#94A3B8] truncate">{adminEmail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 bg-[#0F172A] text-[#E2E8F0] h-full flex flex-col z-50">
            <div className="px-5 h-16 flex items-center justify-between border-b border-white/10">
              <span className="text-base font-bold text-white">Alder Admin</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1 text-[#CBD5E1]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      tab === item.id ? 'bg-white/15 text-white' : 'text-[#94A3B8]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSwitchToStudentView();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-[#CBD5E1] mt-4 pt-4 border-t border-white/10"
              >
                <UserRound className="w-4 h-4" />
                My Student View
              </button>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E4E7EC] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-[#475569] rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm text-[#64748B] truncate">
              Admin Console <span className="mx-1.5 text-[#CBD5E1]">/</span>{' '}
              <span className="font-medium text-[#0F172A]">{titles[tab]}</span>
            </p>
          </div>

          {!alreadySeeded && students.length === 0 && !loading && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeed()}
              className="px-3.5 py-1.5 text-xs font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {seeding ? 'Loading cohort...' : 'Load sample cohort'}
            </button>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto">
          {error && (
            <div className="mb-6 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]" role="alert">
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              <div className="h-24 bg-white border border-[#E4E7EC] rounded-xl animate-pulse" />
              <div className="h-64 bg-white border border-[#E4E7EC] rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {tab === 'overview' && (
                <div className="space-y-8">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">Registrar Overview</h1>
                      <p className="mt-1 text-sm text-[#64748B]">
                        Manage student profiles, courses, daily attendance roll calls, and grade reporting across the cohort.
                      </p>
                    </div>
                  </div>

                  {/* Cohort KPIs */}
                  <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
                      <p className="text-xs font-medium text-[#64748B]">Total students</p>
                      <p className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
                        {students.length}
                      </p>
                      <p className="mt-1 text-xs text-[#64748B]">
                        {students.filter((s) => s.status === 'active').length} active
                      </p>
                    </div>

                    <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
                      <p className="text-xs font-medium text-[#64748B]">Active courses</p>
                      <p className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
                        {courses.filter((c) => c.isActive).length}
                      </p>
                      <p className="mt-1 text-xs text-[#64748B]">{courses.length} total catalog</p>
                    </div>

                    <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
                      <p className="text-xs font-medium text-[#64748B]">Attendance rate</p>
                      <p className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
                        {attendance.length === 0 ? '—' : `${attStats.rate.toFixed(1)}%`}
                      </p>
                      <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                        {attendance.length} logged sessions
                      </p>
                    </div>

                    <div className="bg-white border border-[#E4E7EC] rounded-xl p-5">
                      <p className="text-xs font-medium text-[#64748B]">Mean GPA</p>
                      <p className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
                        {grades.length === 0 ? '—' : meanGpa.toFixed(2)}
                      </p>
                      <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                        {grades.length} recorded grades
                      </p>
                    </div>
                  </section>

                  {students.length === 0 && !alreadySeeded && (
                    <section className="bg-white border border-[#E4E7EC] rounded-xl p-8 text-center">
                      <h2 className="text-base font-semibold text-[#0F172A]">Your registrar database is ready</h2>
                      <p className="mt-2 text-sm text-[#64748B] max-w-md mx-auto">
                        Add students and courses manually, or load a small sample cohort (3 students, 3 courses, attendance & grades) to explore the dashboards immediately.
                      </p>
                      <div className="mt-5 flex items-center justify-center gap-3">
                        <button
                          type="button"
                          disabled={seeding}
                          onClick={() => void handleSeed()}
                          className="px-4 py-2 text-sm font-medium bg-[#1E3A5F] text-white rounded-lg hover:bg-[#162B47] cursor-pointer disabled:opacity-60"
                        >
                          {seeding ? 'Loading sample cohort...' : 'Load sample cohort'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab('students')}
                          className="px-4 py-2 text-sm font-medium text-[#334155] border border-[#CBD5E1] rounded-lg hover:bg-[#F8F9FB] cursor-pointer"
                        >
                          Add first student
                        </button>
                      </div>
                    </section>
                  )}

                  {/* Charts */}
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl p-6">
                      <div className="flex items-center justify-between mb-5">
                        <div>
                          <h2 className="text-base font-semibold text-[#0F172A]">Grade distribution</h2>
                          <p className="text-xs text-[#64748B]">Count of recorded assessments by letter band</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('grades')}
                          className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                        >
                          Manage grades
                        </button>
                      </div>
                      {grades.length === 0 ? (
                        <div className="h-56 flex items-center justify-center text-sm text-[#64748B]">
                          No grade data recorded yet.
                        </div>
                      ) : (
                        <div className="h-56 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={gradeDistribution} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                              <XAxis dataKey="grade" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} axisLine={false} tickLine={false} />
                              <Tooltip contentStyle={{ borderColor: '#E4E7EC', borderRadius: '8px', fontSize: '12px' }} />
                              <Bar dataKey="count" fill="#1E3A5F" radius={[4, 4, 0, 0]} maxBarSize={48} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6">
                      <div className="flex items-center justify-between mb-5">
                        <div>
                          <h2 className="text-base font-semibold text-[#0F172A]">Attendance breakdown</h2>
                          <p className="text-xs text-[#64748B]">Across all logged course sessions</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setTab('attendance')}
                          className="text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                        >
                          Take roll call
                        </button>
                      </div>
                      {attendancePieData.length === 0 ? (
                        <div className="h-56 flex items-center justify-center text-sm text-[#64748B]">
                          No attendance logs recorded yet.
                        </div>
                      ) : (
                        <div className="h-56 flex flex-col sm:flex-row items-center gap-4">
                          <div className="w-full h-48 flex-1">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={attendancePieData}
                                  dataKey="value"
                                  nameKey="name"
                                  innerRadius={46}
                                  outerRadius={72}
                                  paddingAngle={2}
                                >
                                  {attendancePieData.map((entry) => (
                                    <Cell key={entry.name} fill={entry.color} />
                                  ))}
                                </Pie>
                                <Tooltip contentStyle={{ borderColor: '#E4E7EC', borderRadius: '8px', fontSize: '12px' }} />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                          <ul className="space-y-2 text-xs text-[#334155] shrink-0 pr-2">
                            {attendancePieData.map((d) => (
                              <li key={d.name} className="flex items-center justify-between gap-4">
                                <span className="flex items-center gap-2">
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                                    style={{ backgroundColor: d.color }}
                                    aria-hidden="true"
                                  />
                                  {d.name}
                                </span>
                                <span className="font-mono tabular-nums font-medium">{d.value}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              )}

              {tab === 'students' && (
                <AdminStudentsView
                  students={students}
                  avatars={avatars}
                  attendance={attendance}
                  grades={grades}
                  onRefresh={loadAll}
                />
              )}

              {tab === 'courses' && <AdminCoursesView courses={courses} onRefresh={loadAll} />}

              {tab === 'attendance' && (
                <AdminAttendanceView
                  students={students}
                  avatars={avatars}
                  courses={courses}
                  attendance={attendance}
                  adminEmail={adminEmail}
                  onRefresh={loadAll}
                />
              )}

              {tab === 'grades' && (
                <AdminGradesView
                  students={students}
                  courses={courses}
                  grades={grades}
                  adminEmail={adminEmail}
                  onRefresh={loadAll}
                />
              )}

              {tab === 'django' && <DjangoBackendView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
