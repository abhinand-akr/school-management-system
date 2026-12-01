# Feature baseline: portals and controls

Inventory captured before the reference-driven redesign. Preserve the current
navigation and the actions listed for each portal.

## Shared shell and authentication

- Every authenticated portal: sidebar navigation, visual-only search field,
  notifications dropdown, theme toggle, optional refresh, mobile menu, logout.
- Sign in with email/Login ID and password; show/hide password.
- Login OTP verification, account activation/request activation, forgot/reset
  password, and session refresh/logout.

## Student portal (`App.jsx`)

**Navigation:** Dashboard; Assignments; Exams & Results; Study Materials;
Attendance; Timetable; Profile; Fees & Payments; Certificates; Progress Card;
AI Learning Assistant.

**Actions:** Refresh dashboard; submit assignment text or attachment; open and
download study resources; view exams/results, attendance, timetable, profile,
and progress card; pay fees online; view/download fee invoices and receipts;
view/download certificates and open certificate verification; ask the AI
assistant questions; logout.

## Teacher portal (`pages/teacher/TeacherDashboard.jsx`)

**Navigation:** Dashboard; My Students; Assignments; My Subjects; Study
Materials; Attendance; Exams & Results; Timetable; My Attendance; Attendance
Regularization; Program Expenses; Leave Management; AI Assistant; Profile.

**Actions:** Refresh dashboard; view students and subjects; create assignments,
review submissions, download submitted files, and grade submissions; upload
and publish/unpublish study materials; mark student attendance; create exams,
enter results, and publish results; manage timetable; mark own attendance;
submit attendance regularization requests, expense claims, and leave requests;
use the AI assistant; update profile/password; logout.

## Principal portal (`pages/PrincipalDashboard.jsx`)

**Navigation:** School Overview; Student Management; Teacher Management;
Academic Oversight; Class Management; Teacher Subject Assignment; Study
Materials; Academic Years; Certificates; Timetable Management; Program
Expenses; Leave Requests; Attendance Regularization; My Profile; My Attendance;
Fee Overview; School Notices.

**Actions:** Refresh dashboard; review/register/edit/promote students and open
student progress cards; create or update teacher accounts/status; manage
classes and subjects; create/publish study materials; create/set the current
academic year; approve/download certificates; manage timetables; submit/review
program expenses; approve/reject leave and attendance regularization requests;
mark own attendance; view fee records; create/publish notices; update profile;
logout.

## Admin portal (`pages/admin/AdminDashboard.jsx`)

**Navigation:** Overview; Exams & Results; Student Management; Teacher
Management; Staff Accounts; Leave Regulation; Attendance Regularization;
Payroll & Salary; Fee Management; Program Expenses; Login Activity; Audit Logs;
Notices & Announcements; Certificate Management; Timetable Management; My
Profile.

**Actions:** Refresh dashboard; view/publish exam results; manage student,
teacher, and staff records; review leave and regularization requests; update
payroll status; create/manage fees and record/view payments or invoices; review
program expenses; inspect login sessions/activity and audit logs; create
notices; create/approve/revoke/download certificates; manage timetables; update
profile/password; logout.

## HR portal (`pages/staff/StaffDashboard.jsx`, role `hr`)

**Navigation:** Overview; My Profile; My Attendance; Employee Directory;
Recruitment; Payroll; Staff Attendance; Leave & Requests; Attendance
Regularization; Document Management; Program Expense Approvals; Notices & Email.

**Actions:** Refresh dashboard; manage employee records; create job openings and
review applications; create/update payroll records; review staff attendance,
leave, and regularization; upload/download/verify documents; approve/reject
program expenses; create notices/send email; submit own leave/regularization
requests and mark own attendance; update profile; logout.

## Clerk portal (`pages/staff/StaffDashboard.jsx`, role `clerk`)

**Navigation:** Overview; My Profile; My Attendance; Student List; Teacher
List; Subject Management; Fee Collection; Certificates; Document Verification;
Class Management; Timetable Management; Program Expenses; Leave & Requests;
Attendance Regularization; Notices & Email.

**Actions:** Refresh dashboard; manage student records, parent links, classes,
and subjects; view teacher records; create fees and record/view payments or
invoices; issue/download certificates; upload/download/verify documents;
manage classes and timetables; submit expenses, leave, and regularization
requests; create notices/send email; mark own attendance; update profile;
logout.

## Parent portal (`pages/ParentDashboard.jsx`)

**Navigation:** Overview; Academic Progress; Fees & Payments; Timetable;
Assignments; Study Materials; Notices; My Profile.

**Actions:** Switch linked child; view attendance, results, assignments,
timetable, and notices; pay fees online and view/download invoices; download
published study materials; update profile; logout.
