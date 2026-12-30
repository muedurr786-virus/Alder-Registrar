import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ASSET_IMAGES,
  computeLetterGrade,
  CONSTRAINTS,
  type AssessmentType,
  type AttendanceRecord,
  type AttendanceStatus,
  type CourseRecord,
  type GradeRecord,
  type StudentRecord,
  type StudentStatus,
} from '../types/models';

const clamp = (value: string, max: number) => value.trim().slice(0, max);

// ---- Role Check ----
export async function checkIsAdmin(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (!emailVerified) return false;
  if (email === 'hridoynecit@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// ---- Students ----
export async function fetchStudentById(studentId: string): Promise<StudentRecord | null> {
  const path = `students/${studentId}`;
  try {
    const snap = await getDoc(doc(db, 'students', studentId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<StudentRecord, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchStudentsForOwner(ownerUid: string): Promise<StudentRecord[]> {
  const path = 'students';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', ownerUid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllStudents(): Promise<StudentRecord[]> {
  const path = 'students';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRecord, 'id'>) }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateStudentInput {
  id: string;
  ownerUid: string;
  studentCode: string;
  fullName: string;
  email: string;
  phone: string;
  department: string;
  semester: string;
  dateOfBirth: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  bio: string;
  status?: StudentStatus;
}

export async function createStudentRecord(input: CreateStudentInput): Promise<void> {
  const path = `students/${input.id}`;
  try {
    await setDoc(doc(db, 'students', input.id), {
      ownerUid: clamp(input.ownerUid, 128),
      studentCode: clamp(input.studentCode.toUpperCase(), CONSTRAINTS.MAX_STUDENT_CODE),
      fullName: clamp(input.fullName, CONSTRAINTS.MAX_NAME),
      email: clamp(input.email.toLowerCase(), CONSTRAINTS.MAX_EMAIL),
      phone: clamp(input.phone, CONSTRAINTS.MAX_PHONE),
      department: clamp(input.department, CONSTRAINTS.MAX_DEPT),
      semester: clamp(input.semester, CONSTRAINTS.MAX_SEMESTER),
      dateOfBirth: CONSTRAINTS.DATE_PATTERN.test(input.dateOfBirth) ? input.dateOfBirth : '',
      address: clamp(input.address, CONSTRAINTS.MAX_ADDRESS),
      guardianName: clamp(input.guardianName, CONSTRAINTS.MAX_NAME),
      guardianPhone: clamp(input.guardianPhone, CONSTRAINTS.MAX_PHONE),
      bio: clamp(input.bio, CONSTRAINTS.MAX_BIO),
      role: 'student',
      status: input.status ?? 'active',
      hasCustomAvatar: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface StudentSelfUpdateInput {
  fullName: string;
  phone: string;
  department: string;
  semester: string;
  dateOfBirth: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  bio: string;
}

export async function updateStudentSelfProfile(studentId: string, input: StudentSelfUpdateInput): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await updateDoc(doc(db, 'students', studentId), {
      fullName: clamp(input.fullName, CONSTRAINTS.MAX_NAME),
      phone: clamp(input.phone, CONSTRAINTS.MAX_PHONE),
      department: clamp(input.department, CONSTRAINTS.MAX_DEPT),
      semester: clamp(input.semester, CONSTRAINTS.MAX_SEMESTER),
      dateOfBirth: CONSTRAINTS.DATE_PATTERN.test(input.dateOfBirth) ? input.dateOfBirth : '',
      address: clamp(input.address, CONSTRAINTS.MAX_ADDRESS),
      guardianName: clamp(input.guardianName, CONSTRAINTS.MAX_NAME),
      guardianPhone: clamp(input.guardianPhone, CONSTRAINTS.MAX_PHONE),
      bio: clamp(input.bio, CONSTRAINTS.MAX_BIO),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface AdminStudentUpdateInput extends StudentSelfUpdateInput {
  ownerUid: string;
  studentCode: string;
  email: string;
  status: StudentStatus;
}

export async function updateStudentByAdmin(studentId: string, input: AdminStudentUpdateInput): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await updateDoc(doc(db, 'students', studentId), {
      ownerUid: clamp(input.ownerUid, 128),
      studentCode: clamp(input.studentCode.toUpperCase(), CONSTRAINTS.MAX_STUDENT_CODE),
      fullName: clamp(input.fullName, CONSTRAINTS.MAX_NAME),
      email: clamp(input.email.toLowerCase(), CONSTRAINTS.MAX_EMAIL),
      phone: clamp(input.phone, CONSTRAINTS.MAX_PHONE),
      department: clamp(input.department, CONSTRAINTS.MAX_DEPT),
      semester: clamp(input.semester, CONSTRAINTS.MAX_SEMESTER),
      dateOfBirth: CONSTRAINTS.DATE_PATTERN.test(input.dateOfBirth) ? input.dateOfBirth : '',
      address: clamp(input.address, CONSTRAINTS.MAX_ADDRESS),
      guardianName: clamp(input.guardianName, CONSTRAINTS.MAX_NAME),
      guardianPhone: clamp(input.guardianPhone, CONSTRAINTS.MAX_PHONE),
      bio: clamp(input.bio, CONSTRAINTS.MAX_BIO),
      status: input.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentAndAvatar(studentId: string): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'avatars', studentId)).catch(() => {
      // Avatar doc may not exist; ignore safely
    });
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Avatars ----
export async function fetchAvatar(studentId: string): Promise<string | null> {
  const path = `avatars/${studentId}`;
  try {
    const snap = await getDoc(doc(db, 'avatars', studentId));
    if (!snap.exists()) return null;
    const data = snap.data() as { dataUrl?: string };
    return data.dataUrl || null;
  } catch {
    return null;
  }
}

export async function saveStudentAvatar(studentId: string, ownerUid: string, dataUrl: string): Promise<void> {
  const path = `avatars/${studentId}`;
  try {
    const safeUrl = dataUrl.slice(0, CONSTRAINTS.MAX_AVATAR_URL);
    await setDoc(doc(db, 'avatars', studentId), {
      ownerUid: clamp(ownerUid, 128),
      dataUrl: safeUrl,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'students', studentId), {
      hasCustomAvatar: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeStudentAvatar(studentId: string): Promise<void> {
  const path = `avatars/${studentId}`;
  try {
    await deleteDoc(doc(db, 'avatars', studentId));
    await updateDoc(doc(db, 'students', studentId), {
      hasCustomAvatar: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Courses ----
export async function fetchActiveCourses(): Promise<CourseRecord[]> {
  const path = 'courses';
  try {
    const q = query(collection(db, path), where('isActive', '==', true), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CourseRecord, 'id'>) }))
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllCourses(): Promise<CourseRecord[]> {
  const path = 'courses';
  try {
    const q = query(collection(db, path), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<CourseRecord, 'id'>) }))
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CourseInput {
  code: string;
  title: string;
  department: string;
  instructor: string;
  credits: number;
  semester: string;
  isActive: boolean;
}

export async function createCourse(input: CourseInput): Promise<void> {
  const id = `crs-${input.code.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36)}`;
  const path = `courses/${id}`;
  try {
    await setDoc(doc(db, 'courses', id), {
      code: clamp(input.code.toUpperCase(), CONSTRAINTS.MAX_COURSE_CODE),
      title: clamp(input.title, CONSTRAINTS.MAX_NAME),
      department: clamp(input.department, CONSTRAINTS.MAX_DEPT),
      instructor: clamp(input.instructor, 100),
      credits: Math.min(12, Math.max(0.5, Number(input.credits) || 3)),
      semester: clamp(input.semester, CONSTRAINTS.MAX_SEMESTER),
      isActive: Boolean(input.isActive),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCourse(courseId: string, input: CourseInput): Promise<void> {
  const path = `courses/${courseId}`;
  try {
    await updateDoc(doc(db, 'courses', courseId), {
      code: clamp(input.code.toUpperCase(), CONSTRAINTS.MAX_COURSE_CODE),
      title: clamp(input.title, CONSTRAINTS.MAX_NAME),
      department: clamp(input.department, CONSTRAINTS.MAX_DEPT),
      instructor: clamp(input.instructor, 100),
      credits: Math.min(12, Math.max(0.5, Number(input.credits) || 3)),
      semester: clamp(input.semester, CONSTRAINTS.MAX_SEMESTER),
      isActive: Boolean(input.isActive),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCourse(courseId: string): Promise<void> {
  const path = `courses/${courseId}`;
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Attendance ----
export async function fetchAttendanceForOwner(ownerUid: string): Promise<AttendanceRecord[]> {
  const path = 'attendance';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', ownerUid), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAttendance(): Promise<AttendanceRecord[]> {
  const path = 'attendance';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveRollCallRow {
  student: StudentRecord;
  course: CourseRecord;
  date: string;
  status: AttendanceStatus;
  note: string;
  markedBy: string;
  existingId?: string;
}

export async function saveAttendanceRollCall(rows: SaveRollCallRow[]): Promise<void> {
  const path = 'attendance';
  try {
    const batch = writeBatch(db);
    for (const row of rows) {
      const docId =
        row.existingId ||
        `att_${row.student.id}_${row.course.id}_${row.date}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const ref = doc(db, 'attendance', docId);
      if (row.existingId) {
        batch.update(ref, {
          ownerUid: clamp(row.student.ownerUid, 128),
          studentName: clamp(row.student.fullName, CONSTRAINTS.MAX_NAME),
          courseCode: clamp(row.course.code, CONSTRAINTS.MAX_COURSE_CODE),
          courseTitle: clamp(row.course.title, CONSTRAINTS.MAX_NAME),
          date: row.date,
          status: row.status,
          note: clamp(row.note, CONSTRAINTS.MAX_NOTE),
          markedBy: clamp(row.markedBy, CONSTRAINTS.MAX_EMAIL),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          studentId: row.student.id,
          ownerUid: clamp(row.student.ownerUid, 128),
          studentName: clamp(row.student.fullName, CONSTRAINTS.MAX_NAME),
          courseId: row.course.id,
          courseCode: clamp(row.course.code, CONSTRAINTS.MAX_COURSE_CODE),
          courseTitle: clamp(row.course.title, CONSTRAINTS.MAX_NAME),
          date: row.date,
          status: row.status,
          note: clamp(row.note, CONSTRAINTS.MAX_NOTE),
          markedBy: clamp(row.markedBy, CONSTRAINTS.MAX_EMAIL),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAttendanceRecord(attendanceId: string): Promise<void> {
  const path = `attendance/${attendanceId}`;
  try {
    await deleteDoc(doc(db, 'attendance', attendanceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Grades ----
export async function fetchGradesForOwner(ownerUid: string): Promise<GradeRecord[]> {
  const path = 'grades';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', ownerUid), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) }))
      .sort((a, b) => a.courseCode.localeCompare(b.courseCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllGrades(): Promise<GradeRecord[]> {
  const path = 'grades';
  try {
    const q = query(collection(db, path), limit(500));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) }))
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveGradeInput {
  student: StudentRecord;
  course: CourseRecord;
  assessmentTitle: string;
  assessmentType: AssessmentType;
  score: number;
  maxScore: number;
  semester: string;
  remarks: string;
  gradedBy: string;
}

export async function createGradeRecord(input: SaveGradeInput): Promise<void> {
  const id = `grd_${input.student.id}_${Date.now().toString(36)}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  const path = `grades/${id}`;
  const maxScore = Math.min(1000, Math.max(1, Number(input.maxScore) || 100));
  const score = Math.min(maxScore, Math.max(0, Number(input.score) || 0));
  try {
    await setDoc(doc(db, 'grades', id), {
      studentId: input.student.id,
      ownerUid: clamp(input.student.ownerUid, 128),
      studentName: clamp(input.student.fullName, CONSTRAINTS.MAX_NAME),
      courseId: input.course.id,
      courseCode: clamp(input.course.code, CONSTRAINTS.MAX_COURSE_CODE),
      courseTitle: clamp(input.course.title, CONSTRAINTS.MAX_NAME),
      assessmentTitle: clamp(input.assessmentTitle, CONSTRAINTS.MAX_NAME),
      assessmentType: input.assessmentType,
      score,
      maxScore,
      letterGrade: computeLetterGrade(score, maxScore),
      semester: clamp(input.semester, CONSTRAINTS.MAX_SEMESTER),
      remarks: clamp(input.remarks, CONSTRAINTS.MAX_REMARKS),
      gradedBy: clamp(input.gradedBy, CONSTRAINTS.MAX_EMAIL),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGradeRecord(gradeId: string, input: SaveGradeInput): Promise<void> {
  const path = `grades/${gradeId}`;
  const maxScore = Math.min(1000, Math.max(1, Number(input.maxScore) || 100));
  const score = Math.min(maxScore, Math.max(0, Number(input.score) || 0));
  try {
    await updateDoc(doc(db, 'grades', gradeId), {
      ownerUid: clamp(input.student.ownerUid, 128),
      studentName: clamp(input.student.fullName, CONSTRAINTS.MAX_NAME),
      courseCode: clamp(input.course.code, CONSTRAINTS.MAX_COURSE_CODE),
      courseTitle: clamp(input.course.title, CONSTRAINTS.MAX_NAME),
      assessmentTitle: clamp(input.assessmentTitle, CONSTRAINTS.MAX_NAME),
      assessmentType: input.assessmentType,
      score,
      maxScore,
      letterGrade: computeLetterGrade(score, maxScore),
      semester: clamp(input.semester, CONSTRAINTS.MAX_SEMESTER),
      remarks: clamp(input.remarks, CONSTRAINTS.MAX_REMARKS),
      gradedBy: clamp(input.gradedBy, CONSTRAINTS.MAX_EMAIL),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGradeRecord(gradeId: string): Promise<void> {
  const path = `grades/${gradeId}`;
  try {
    await deleteDoc(doc(db, 'grades', gradeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Explicit One-Time Sample Cohort Seeder (Admin Action Only) ----
export async function checkSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'seed'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch {
    return false;
  }
}

export async function seedSampleCohort(adminEmail: string): Promise<void> {
  const path = 'meta/seed';
  try {
    // Batch 1: Students, Avatars, and Courses (must commit before attendance/grades so exists() passes)
    const b1 = writeBatch(db);
    const sampleStudents = [
      {
        id: 'stu_clara_bennett',
        studentCode: 'ALU-26-CS101',
        fullName: 'Clara Bennett',
        email: 'clara.bennett@alder.edu',
        phone: '+1 415 555 0142',
        department: 'Computer Science',
        semester: 'Fall 2026',
        dateOfBirth: '2004-05-14',
        address: '412 Cedar Hall, North Campus',
        guardianName: 'Martin Bennett',
        guardianPhone: '+1 415 555 0199',
        bio: 'Focusing on distributed systems and database internals.',
        avatar: ASSET_IMAGES.avatarStudentOne,
      },
      {
        id: 'stu_mei_lin',
        studentCode: 'ALU-26-SE104',
        fullName: 'Mei Lin Zhou',
        email: 'mei.zhou@alder.edu',
        phone: '+1 415 555 0178',
        department: 'Software Engineering',
        semester: 'Fall 2026',
        dateOfBirth: '2004-09-22',
        address: '208 Oak Residence, West Quad',
        guardianName: 'Wei Zhou',
        guardianPhone: '+1 415 555 0183',
        bio: 'Undergraduate researcher in human-computer interaction.',
        avatar: ASSET_IMAGES.avatarStudentTwo,
      },
      {
        id: 'stu_david_okafor',
        studentCode: 'ALU-26-DS109',
        fullName: 'David Okafor',
        email: 'david.okafor@alder.edu',
        phone: '+1 415 555 0161',
        department: 'Data Science',
        semester: 'Fall 2026',
        dateOfBirth: '2003-12-03',
        address: '118 Maple Annex, East Campus',
        guardianName: 'Grace Okafor',
        guardianPhone: '+1 415 555 0120',
        bio: 'Applied statistics and time-series forecasting enthusiast.',
        avatar: '',
      },
    ];

    const sampleCourses = [
      {
        id: 'crs_cs204',
        code: 'CS-204',
        title: 'Data Structures & Algorithms',
        department: 'Computer Science',
        instructor: 'Dr. Hannah Morales',
        credits: 4,
        semester: 'Fall 2026',
      },
      {
        id: 'crs_se301',
        code: 'SE-301',
        title: 'Web Engineering with Django',
        department: 'Software Engineering',
        instructor: 'Prof. Samuel Patel',
        credits: 3,
        semester: 'Fall 2026',
      },
      {
        id: 'crs_math210',
        code: 'MATH-210',
        title: 'Linear Algebra & Probability',
        department: 'Mathematics',
        instructor: 'Dr. Robert Lindqvist',
        credits: 3,
        semester: 'Fall 2026',
      },
    ];

    for (const s of sampleStudents) {
      b1.set(doc(db, 'students', s.id), {
        ownerUid: '',
        studentCode: s.studentCode,
        fullName: s.fullName,
        email: s.email,
        phone: s.phone,
        department: s.department,
        semester: s.semester,
        dateOfBirth: s.dateOfBirth,
        address: s.address,
        guardianName: s.guardianName,
        guardianPhone: s.guardianPhone,
        bio: s.bio,
        role: 'student',
        status: 'active',
        hasCustomAvatar: Boolean(s.avatar),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (s.avatar) {
        b1.set(doc(db, 'avatars', s.id), {
          ownerUid: '',
          dataUrl: s.avatar,
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const c of sampleCourses) {
      b1.set(doc(db, 'courses', c.id), {
        code: c.code,
        title: c.title,
        department: c.department,
        instructor: c.instructor,
        credits: c.credits,
        semester: c.semester,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await b1.commit();

    // Batch 2: Sample attendance & grades + sentinel
    const b2 = writeBatch(db);
    const dates = ['2026-12-21', '2026-12-23', '2026-12-28'];
    const statuses: AttendanceStatus[] = ['present', 'present', 'late'];

    sampleStudents.forEach((s, si) => {
      dates.forEach((date, di) => {
        const c = sampleCourses[di % sampleCourses.length];
        const status: AttendanceStatus = si === 2 && di === 1 ? 'absent' : statuses[(si + di) % statuses.length];
        b2.set(doc(db, 'attendance', `att_seed_${s.id}_${date}`), {
          studentId: s.id,
          ownerUid: '',
          studentName: s.fullName,
          courseId: c.id,
          courseCode: c.code,
          courseTitle: c.title,
          date,
          status,
          note: status === 'late' ? 'Arrived 10 minutes after roll call' : status === 'absent' ? 'Unexcused absence' : '',
          markedBy: adminEmail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    });

    const sampleGrades: { sIdx: number; cIdx: number; title: string; type: AssessmentType; score: number; max: number }[] = [
      { sIdx: 0, cIdx: 0, title: 'Midterm Examination', type: 'midterm', score: 91, max: 100 },
      { sIdx: 0, cIdx: 1, title: 'Django Auth Lab', type: 'lab', score: 46, max: 50 },
      { sIdx: 1, cIdx: 1, title: 'REST API Project', type: 'assignment', score: 95, max: 100 },
      { sIdx: 1, cIdx: 2, title: 'Matrix Quiz 2', type: 'quiz', score: 26, max: 30 },
      { sIdx: 2, cIdx: 0, title: 'Midterm Examination', type: 'midterm', score: 78, max: 100 },
      { sIdx: 2, cIdx: 2, title: 'Probability Set 3', type: 'assignment', score: 84, max: 100 },
    ];

    sampleGrades.forEach((g, idx) => {
      const s = sampleStudents[g.sIdx];
      const c = sampleCourses[g.cIdx];
      b2.set(doc(db, 'grades', `grd_seed_${idx}`), {
        studentId: s.id,
        ownerUid: '',
        studentName: s.fullName,
        courseId: c.id,
        courseCode: c.code,
        courseTitle: c.title,
        assessmentTitle: g.title,
        assessmentType: g.type,
        score: g.score,
        maxScore: g.max,
        letterGrade: computeLetterGrade(g.score, g.max),
        semester: 'Fall 2026',
        remarks: g.score / g.max >= 0.85 ? 'Strong analytical work.' : 'Solid progress; review edge cases.',
        gradedBy: adminEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    b2.set(doc(db, 'meta', 'seed'), {
      seeded: true,
      seededBy: adminEmail,
      seededAt: serverTimestamp(),
    });

    await b2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
