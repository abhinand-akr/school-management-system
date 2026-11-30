const express = require("express");
const cors = require("cors");

const app = express();

// ============================================
// MIDDLEWARE
// ============================================

// Baseline security headers. Configure HTTPS/HSTS at the production reverse proxy too.
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  next();
});

// Parse incoming JSON request bodies.
// This must run before the API routes.
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Allow the local React/Vite frontend to access the API.
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];
if (process.env.CLIENT_URL) {
  const configuredOrigin = new URL(process.env.CLIENT_URL).origin;
  if (!allowedOrigins.includes(configuredOrigin)) {
    allowedOrigins.push(configuredOrigin);
  }
}

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ============================================
// ROUTE IMPORTS
// ============================================

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const adminRoutes = require("./routes/adminRoutes");
const studentRoutes = require("./routes/studentRoutes");
const classRoutes = require("./routes/classRoutes");
const subjectRoutes = require("./routes/subjectRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const assignmentRoutes = require("./routes/assignmentRoutes");
const examRoutes = require("./routes/examRoutes");
const timetableRoutes = require("./routes/timetableRoutes");
const studyMaterialRoutes = require("./routes/studyMaterialRoutes");
const questionRoutes = require("./routes/questionRoutes");
const admissionRoutes = require("./routes/admissionRoutes");
const studentDashboardRoutes = require("./routes/studentDashboardRoutes");
const teacherDashboardRoutes = require("./routes/teacherDashboardRoutes");
const leaveRoutes = require("./routes/leaveRoutes");
const feeRoutes = require("./routes/feeRoutes");
const certificateRoutes = require("./routes/certificateRoutes");
const operationsRoutes = require("./routes/operationsRoutes");
const aiRoutes = require("./routes/aiRoutes");
const parentDashboardRoutes = require("./routes/parentDashboardRoutes");
const auditRoutes = require("./routes/auditRoutes");
const adminSystemRoutes = require("./routes/adminSystemRoutes");
const academicYearRoutes = require("./routes/academicYearRoutes");
const regularizationRoutes = require("./routes/regularizationRoutes");
const loginActivityRoutes = require("./routes/loginActivityRoutes");

// ============================================
// HEALTH CHECK
// ============================================

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "School Management System API is running.",
  });
});

// ============================================
// API ROUTES
// ============================================

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin", adminRoutes);

app.use("/api/students", studentRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/subjects", subjectRoutes);

app.use("/api/attendance", attendanceRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/timetable", timetableRoutes);
app.use("/api/study-materials", studyMaterialRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/admissions", admissionRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/fees", feeRoutes);
app.use("/api/certificates", certificateRoutes);
app.use("/api/operations", operationsRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/parent/dashboard", parentDashboardRoutes);
app.use("/api/audit-logs", auditRoutes);
app.use("/api/admin/system", adminSystemRoutes);
app.use("/api/academic-years", academicYearRoutes);
app.use("/api/attendance-regularization", regularizationRoutes);
app.use("/api/security/login-activity", loginActivityRoutes);

// Dashboards
app.use("/api/student/dashboard", studentDashboardRoutes);
app.use("/api/teacher/dashboard", teacherDashboardRoutes);

// ============================================
// NOT FOUND HANDLER
// ============================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// ============================================
// ERROR HANDLER
// ============================================

app.use((err, req, res, next) => {
  console.error("API error:", err);

  if (res.headersSent) {
    return next(err);
  }

  res.status(err.status || 500).json({
    success: false,
    message:
      err.status && err.status < 500
        ? err.message
        : "An unexpected server error occurred.",
  });
});

module.exports = app;