# Security Specification — Alder Registrar

## 1. Data Invariants
1. **Strict PII Isolation**: A student profile in `/students/{studentId}` contains PII (`email`, `phone`, `address`, `dateOfBirth`, `guardianPhone`). Only the record owner (`ownerUid == request.auth.uid`) or a verified admin (`isAdmin()`) may `get` or `list` it.
2. **Admin-Only ID Lifecycle & Self-Service Boundaries**: Only verified admins may create or delete student IDs/profiles in `/students/{studentId}`. Students can update ONLY their own allowed personal profile fields (cannot modify `role`, `status`, `ownerUid`, `studentCode`, or `createdAt`) and manage their own avatar (`/avatars/{uid}`).
3. **Immutable Academic Records for Students**: Only verified admins may create, update, or delete `/courses`, `/attendance`, or `/grades`. Students can only read their own attendance and grade rows where `ownerUid == request.auth.uid`.
4. **Relational Integrity**: Every `/attendance` and `/grades` document must reference an existing `/students/{studentId}` and `/courses/{courseId}` document on creation.
5. **Email Verification Gate**: All authenticated read/write gates require `request.auth.token.email_verified == true`. Bootstrapped admin access checks both the email string (`hridoynecit@gmail.com`) and `email_verified == true`.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must match `request.time`.

## 2. The "Dirty Dozen" Malicious Payloads (All Must Return `PERMISSION_DENIED`)
1. **Identity Spoofing on Profile Create**: Student A attempts `setDoc(/students/studentB, { ownerUid: 'studentB', ... })`.
2. **Privilege Escalation on Profile Create**: Student A sets `role: 'admin'` in `/students/studentA`.
3. **Privilege Escalation on Profile Update**: Student A sends `{ role: 'admin' }` or `{ status: 'graduated' }` in `updateDoc(/students/studentA)`.
4. **Shadow Field Injection**: Student A injects `{ isVerified: true }` during profile create or update.
5. **Unverified Email Admin Spoof**: Token has `email: 'hridoynecit@gmail.com'` with `email_verified: false`.
6. **Cross-Student PII Read**: Student A runs `getDoc(/students/studentB)` or unbounded `getDocs(collection(db, 'students'))`.
7. **Student Writes Own Grade**: Student A creates or updates `/grades/g1` with `score: 100`.
8. **Student Writes Own Attendance**: Student A modifies `/attendance/a1` from `absent` to `present`.
9. **Resource Poisoning via Oversized ID**: Client creates `/students/${'a'.repeat(500)}`.
10. **Avatar Payload Overflow**: Student uploads `dataUrl` exceeding `90000` characters or non-image URI (`javascript:alert(1)`).
11. **Orphaned Grade Create**: Admin attempts creating a grade referencing a non-existent `studentId` or `courseId`.
12. **Client Timestamp Tampering**: Client sends `createdAt: Timestamp.fromDate(new Date('2020-01-01'))` instead of `serverTimestamp()`.
