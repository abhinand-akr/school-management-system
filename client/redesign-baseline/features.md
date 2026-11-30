# Features Checklist (Portals & Tabs)

## 1. Student Portal (`App.jsx`)
- **Nav Items / Tabs:**
  - Dashboard
  - Assignments
  - Exams & Results
  - Study Materials
  - Attendance
  - Timetable
  - Profile
  - Fees & Payments
  - Certificates
  - Progress Card
  - AI Learning Assistant
- **Actions:**
  - Submit assignment
  - Pay fees / download invoice
  - Request certificate / view verification
  - Download study material
  - Interact with AI assistant
  - Logout / Refresh

## 2. Teacher Portal (`TeacherDashboard.jsx`)
- **Nav Items / Tabs:**
  - Dashboard
  - My Students
  - Assignments
  - My Subjects
  - Study Materials
  - Attendance
  - Exams & Results
  - Timetable
  - My Attendance
  - Attendance Regularization
  - Program Expenses
  - Leave Management
  - AI Assistant
  - Profile
- **Actions:**
  - Create/edit assignments, grade submissions
  - Mark student attendance
  - Enter exam results
  - Upload study materials
  - Mark self attendance
  - Request leave / regularization / expense claim

## 3. Principal Portal (`PrincipalDashboard.jsx`)
- **Nav Items / Tabs:**
  - School Overview
  - Student Management
  - Teacher Management
  - Academic Oversight
  - Class Management
  - Teacher Subject Assignment
  - Study Materials
  - Academic Years
  - Certificates
  - Timetable Management
  - Program Expenses
  - Leave Requests
  - Attendance Regularization
  - My Profile
  - My Attendance
  - Fee Overview
  - School Notices
- **Actions:**
  - Register student / edit student
  - Create teacher account
  - Approve/reject leave requests, regularizations, certificates, expenses
  - Configure timetable, academic years, classes, subjects
  - Broadcast notices

## 4. Admin Portal (`AdminDashboard.jsx`)
- **Nav Items / Tabs:**
  - Overview
  - User & Role Management
  - Fee & Finance Management
  - System Settings & Logs
  - Academic Structure
  - Announcements & Notices
  - Audit Logs & Activity
- **Actions:**
  - Manage users, roles, permissions
  - Manage fee structures, collections
  - Configure system settings
  - View audit logs & security logs

## 5. HR Portal (`StaffDashboard.jsx` when role === 'hr')
- **Nav Items / Tabs:**
  - Overview
  - My Profile
  - My Attendance
  - Employee Directory
  - Recruitment
  - Payroll
  - Staff Attendance
  - Leave & Requests
  - Attendance Regularization
  - Document Management
  - Program Expense Approvals
  - Notices & Email
- **Actions:**
  - Add/edit employee records
  - Post job openings / review applications
  - Process payroll records
  - Review staff attendance, leaves, regularizations, expense claims
  - Upload compliance documents / broadcast notices

## 6. Clerk Portal (`StaffDashboard.jsx` when role !== 'hr')
- **Nav Items / Tabs:**
  - Overview
  - My Profile
  - My Attendance
  - Student List
  - Teacher List
  - Subject Management
  - Fee Collection
  - Certificates
  - Document Verification
  - Class Management
  - Timetable Management
  - Program Expenses
  - Leave & Requests
  - Attendance Regularization
  - Notices & Email
- **Actions:**
  - Collect fees / record payments
  - Verify student/staff documents
  - Issue certificates
  - Manage student classes and enrollments
  - Submit program expenses and leave requests

## 7. Parent Portal (`ParentDashboard.jsx`)
- **Nav Items / Tabs:**
  - Dashboard (overview for linked children)
  - Children & Attendance
  - Academic Results & Assignments
  - Fees & Invoices
  - Notices & Communications
  - Profile / Linked Children Switcher
- **Actions:**
  - View child progress, attendance, results
  - Pay fees / view invoices
  - Read school notices
