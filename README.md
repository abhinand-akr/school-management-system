# School Management System

A full-stack MERN platform that runs a school's day-to-day work in one place: admissions, classes, timetables, attendance, assignments, exams, fees, certificates, staff and payroll. It has separate role-based portals for seven kinds of users.

Built as a freelance project.

![Student dashboard](client/redesign-screenshots/phase-4/student-dashboard-desktop.png)

## Features

### Role-based portals

Seven roles, each with its own dashboard and permissions, enforced with JWT authentication and role-based access control:

| Role | What they can do |
|---|---|
| **Admin** | Manage users, classes, subjects, academic years, fees, system settings and audit logs |
| **Principal** | School-wide overview, approvals and reports |
| **Teacher** | Mark attendance, manage assignments and grading, publish exam results, share study materials |
| **Student** | View timetable, attendance, assignments, results, fees and certificates |
| **Parent** | Track their child's attendance, results and fees |
| **HR** | Staff attendance, leave, payroll, job openings and applications |
| **Clerk** | Admissions, documents and day-to-day office records |

### Academics
- Classes, subjects, timetables and academic years
- Student attendance, with attendance regularization requests
- Assignments with submissions and grading
- Exams, question bank and result publishing
- Study materials

### Operations
- Admissions and student registration
- Fee management, with online payments through Razorpay
- PDF certificates (PDFKit) with a public certificate verification page
- Staff attendance, leave requests, expense claims and payroll
- Notices and announcements

### Security and accounts
- JWT authentication, password hashing with bcrypt
- OTP-based password reset and account activation
- Email notifications over SMTP (Nodemailer)
- Login activity tracking, session management and audit logs

### Extras
- AI assistant powered by the OpenAI API
- Dashboards with charts (Recharts)
- Responsive layout for desktop and mobile

## Tech Stack

- **Frontend:** React, Vite, Axios, Recharts, lucide-react
- **Backend:** Node.js, Express.js, MongoDB, Mongoose
- **Auth and security:** JWT, bcryptjs, role-based access control
- **Services:** Nodemailer (SMTP), PDFKit, Razorpay, OpenAI API
- **Testing:** Node.js built-in test runner (`node --test`)
- **Deployment:** Render (API), configured in `render.yaml`

## Project Structure

```text
school-management-system/
├── client/                  # React frontend (Vite)
│   └── src/
│       ├── components/      # Shared UI, forms and workspaces
│       ├── pages/           # Role dashboards: admin/, teacher/, staff/, student, parent, principal
│       └── utils/
│
├── server/                  # Node.js + Express API
│   ├── src/
│   │   ├── controllers/
│   │   ├── models/          # 29 Mongoose models
│   │   ├── routes/          # 26 route modules under /api
│   │   ├── middleware/      # JWT auth and role checks
│   │   ├── services/        # Email service
│   │   └── utils/           # Admin seeding and helpers
│   ├── test/                # API tests
│   └── server.js
│
└── render.yaml              # Render deployment config
```

## Getting Started

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)

### 1. Clone

```bash
git clone https://github.com/abhinand-akr/school-management-system.git
cd school-management-system
```

### 2. Backend

```bash
cd server
npm install
```

Create `server/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/school_management
JWT_SECRET=your-jwt-secret
CLIENT_URL=http://localhost:5173

# First admin account (used by npm run seed:admin)
ADMIN_NAME=Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=choose-a-strong-password

# Email (SMTP)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email
SMTP_PASS=your-app-password
EMAIL_FROM=your-email

# Optional
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
OPENAI_API_KEY=
OPENAI_MODEL=
```

Create the first admin and start the API:

```bash
npm run seed:admin
npm run dev
```

Run the tests:

```bash
npm test
```

### 3. Frontend

In a new terminal:

```bash
cd client
npm install
npm run dev
```

The frontend calls `http://localhost:5000/api` by default. To use another API URL, create `client/.env` with:

```env
VITE_API_BASE_URL=https://your-api-url/api
```

## Author

**Abhinand K Rajeevan** · [LinkedIn](https://www.linkedin.com/in/abhinand-k-rajeevan/) · [GitHub](https://github.com/abhinand-akr)
