import type { Timestamp } from 'firebase/firestore';

// Synced verbatim with firebase-blueprint.json & firestore.rules
export const CONSTRAINTS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  CODE_PATTERN: /^[A-Z0-9-]+$/,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  EMAIL_PATTERN: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  MAX_NAME: 120,
  MAX_EMAIL: 160,
  MAX_PHONE: 32,
  MAX_DEPT: 80,
  MAX_SEMESTER: 40,
  MAX_ADDRESS: 240,
  MAX_BIO: 500,
  MAX_NOTE: 240,
  MAX_REMARKS: 300,
  MAX_AVATAR_URL: 90000,
  MAX_COURSE_CODE: 20,
  MAX_STUDENT_CODE: 32,
} as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = 'hridoynecit@gmail.com';

export const ASSET_IMAGES = {
  campusBanner: '/src/assets/images/campus_signin_banner_1798615495427.jpg',
  avatarStudentOne: '/src/assets/images/avatar_student_one_1798615493796.jpg',
  avatarStudentTwo: '/src/assets/images/avatar_student_two_1798615494429.jpg',
  avatarAdmin: '/src/assets/images/avatar_admin_registrar_1798615495053.jpg',
} as const;

export type StudentStatus = 'active' | 'inactive' | 'graduated';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type AssessmentType = 'assignment' | 'quiz' | 'midterm' | 'final' | 'lab';
export type LetterGrade = 'A+' | 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'C-' | 'D' | 'F';

export interface StudentRecord {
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
  role: 'student';
  status: StudentStatus;
  hasCustomAvatar: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AvatarRecord {
  id: string;
  ownerUid: string;
  dataUrl: string;
  updatedAt?: Timestamp;
}

export interface CourseRecord {
  id: string;
  code: string;
  title: string;
  department: string;
  instructor: string;
  credits: number;
  semester: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  ownerUid: string;
  studentName: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  date: string;
  status: AttendanceStatus;
  note: string;
  markedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GradeRecord {
  id: string;
  studentId: string;
  ownerUid: string;
  studentName: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  assessmentTitle: string;
  assessmentType: AssessmentType;
  score: number;
  maxScore: number;
  letterGrade: LetterGrade;
  semester: string;
  remarks: string;
  gradedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const GRADE_POINTS: Record<LetterGrade, number> = {
  'A+': 4.0,
  A: 4.0,
  'A-': 3.7,
  'B+': 3.3,
  B: 3.0,
  'B-': 2.7,
  'C+': 2.3,
  C: 2.0,
  'C-': 1.7,
  D: 1.0,
  F: 0.0,
};

export const DEPARTMENTS = [
  'Computer Science',
  'Software Engineering',
  'Electrical Engineering',
  'Business Administration',
  'Mathematics',
  'Data Science',
  'Economics',
  'Civil Engineering',
];

export const SEMESTERS = [
  'Spring 2026',
  'Summer 2026',
  'Fall 2026',
  'Spring 2027',
];

export function computeLetterGrade(score: number, maxScore: number): LetterGrade {
  if (maxScore <= 0) return 'F';
  const pct = (score / maxScore) * 100;
  if (pct >= 93) return 'A+';
  if (pct >= 88) return 'A';
  if (pct >= 84) return 'A-';
  if (pct >= 80) return 'B+';
  if (pct >= 76) return 'B';
  if (pct >= 72) return 'B-';
  if (pct >= 68) return 'C+';
  if (pct >= 64) return 'C';
  if (pct >= 60) return 'C-';
  if (pct >= 50) return 'D';
  return 'F';
}

export function computeGPA(grades: GradeRecord[]): number {
  if (grades.length === 0) return 0;
  const total = grades.reduce((sum, g) => sum + (GRADE_POINTS[g.letterGrade] ?? 0), 0);
  return Number((total / grades.length).toFixed(2));
}

export function computeAttendanceStats(records: AttendanceRecord[]) {
  const counts = { present: 0, late: 0, absent: 0, excused: 0 };
  for (const r of records) {
    counts[r.status] = (counts[r.status] || 0) + 1;
  }
  const total = records.length;
  const attended = counts.present + counts.late + counts.excused;
  const rate = total === 0 ? 100 : Math.round((attended / total) * 1000) / 10;
  return { ...counts, total, rate };
}

export function generateStudentCode(seed?: string): string {
  const clean = (seed || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ALU-26-${clean || 'ST'}${rand}`;
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'ST';
}

export function formatDateISO(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function formatTimestampDate(ts?: Timestamp): string {
  if (!ts) return 'Just now';
  try {
    return ts.toDate().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Resizes and compresses an uploaded image file to a crisp 256x256 JPEG data URL
 * strictly bounded under CONSTRAINTS.MAX_AVATAR_URL for safe Firestore storage.
 */
export function processAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Please choose a JPEG, PNG, or WebP image file.'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Image must be smaller than 8 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file is not a valid image.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to process image in this browser.'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        let quality = 0.84;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 78000 && quality > 0.35) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > CONSTRAINTS.MAX_AVATAR_URL) {
          reject(new Error('Compressed image is still too large. Please pick a simpler photo.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
