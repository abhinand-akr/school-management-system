import { useEffect, useLayoutEffect, useState } from "react";
import axios from "axios";
import TeacherDashboard from "./pages/teacher/TeacherDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";
import StaffDashboard from "./pages/staff/StaffDashboard";
import StudentFeesPage from "./pages/StudentFeesPage";
import StudentCertificatesPage from "./pages/StudentCertificatesPage";
import CertificateVerificationPage from "./pages/CertificateVerificationPage";
import AiAssistantPage from "./pages/AiAssistantPage";
import ParentDashboard from "./pages/ParentDashboard";
import PrincipalDashboard from "./pages/PrincipalDashboard";
import StudyMaterialResource from "./components/StudyMaterialResource";
import {
  LayoutDashboard,
  ClipboardList,
  CalendarDays,
  BookOpen,
  UserRound,
  GraduationCap,
  ArrowUpRight,
  FileText,
  Clock,
  CheckCircle2,
  Trophy,
  LogOut,
  Menu,
  X,
  BookOpenCheck,
  ArrowRight,
  ExternalLink,
  CalendarCheck,
  Mail,
  LockKeyhole,
  RefreshCw,
  Star,
  CreditCard,
  Award,
  Eye,
  EyeOff,
  Sparkles,
} from "lucide-react";
import "./App.css";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const TOKEN_KEY = "school_user_token";
const REFRESH_TOKEN_KEY = "school_refresh_token";
let refreshInFlight = null;
const ROLE_KEY = "school_user_role";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Assignments", icon: ClipboardList },
  { label: "Exams & Results", icon: CalendarDays },
  { label: "Study Materials", icon: BookOpen },
  { label: "Attendance", icon: UserRound },
  { label: "Timetable", icon: CalendarCheck },
  { label: "Profile", icon: GraduationCap },
  { label: "Fees & Payments", icon: CreditCard },
  { label: "Certificates", icon: Award },
  { label: "Progress Card", icon: Trophy },
  { label: "AI Learning Assistant", icon: Sparkles },
];

function formatDate(value) {
  if (!value) return "Not scheduled";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not scheduled";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(value) {
  if (!value) return "";

  const [hours, minutes] = value.split(":").map(Number);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return value;
  }

  const date = new Date();
  date.setHours(hours, minutes, 0, 0);

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function getInitials(name = "Student") {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "ST"
  );
}

function getSubmissionLabel(status) {
  if (status === "graded") return "Graded";
  if (status === "submitted") return "Submitted";
  return "Pending";
}

function StatusBadge({ status }) {
  const normalized = String(status || "pending").toLowerCase();

  return (
    <span className={`status-badge status-${normalized}`}>
      {(normalized === "graded" || normalized === "submitted") && (
        <CheckCircle2 size={14} />
      )}
      {getSubmissionLabel(normalized)}
    </span>
  );
}

function SectionHeading({ icon: Icon, title, action, onAction }) {
  return (
    <div className="section-heading">
      <div className="section-title">
        <span className="section-title-icon">
          <Icon size={20} />
        </span>
        <h2>{title}</h2>
      </div>

      {action && (
        <button
          className="text-link"
          type="button"
          onClick={onAction}
        >
          {action}
          <ArrowRight size={15} />
        </button>
      )}
    </div>
  );
}

function EmptyState({
  icon: Icon = BookOpen,
  title,
  description,
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <Icon size={30} strokeWidth={1.5} />
      </div>

      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className={`stat-card stat-${color}`}>
      <div className="stat-card-top">
        <span className="stat-icon">
          <Icon size={19} />
        </span>

        <ArrowUpRight className="stat-arrow" size={17} />
      </div>

      <p>{label}</p>
      <strong>{value ?? 0}</strong>
    </div>
  );
}

// =====================================================
// ASSIGNMENT CARD WITH SUBMISSION FORM
// =====================================================

function AssignmentCard({ assignment, onSubmitAssignment }) {
  const [showSubmitForm, setShowSubmitForm] = useState(false);
  const [answerText, setAnswerText] = useState("");
  const [attachment, setAttachment] = useState(null);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    if (!answerText.trim() && !attachment) {
      setSubmitError("Enter an answer or attach a file.");
      return;
    }

    if (attachment && attachment.size > 3 * 1024 * 1024) {
      setSubmitError("Attachment must be 3 MB or smaller.");
      return;
    }

    const supportedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "text/plain",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (attachment && !supportedTypes.includes(attachment.type)) {
      setSubmitError("Upload a PDF, DOCX, PNG, JPEG, or TXT file.");
      return;
    }

    setSubmitLoading(true);
    setSubmitError("");
    setSubmitSuccess("");

    try {
      await onSubmitAssignment(
        assignment._id,
        answerText.trim(),
        attachment
      );

      setAnswerText("");
      setAttachment(null);
      setShowSubmitForm(false);
      setSubmitSuccess("Your answer was submitted successfully.");
    } catch (error) {
      setSubmitError(
        error.response?.data?.message ||
        error.message ||
        "Unable to submit this assignment. Please try again."
      );
    } finally {
      setSubmitLoading(false);
    }
  }

  return (
    <article className="assignment-card">
      <div className="assignment-main">
        <div className="assignment-topline">
          <span className="subject-tag">
            {assignment.subjectId?.name || "General"}
          </span>

          <StatusBadge status={assignment.submissionStatus} />
        </div>

        <h3>{assignment.title}</h3>

        <p className="assignment-description">
          {assignment.description || "No description provided."}
        </p>

        <div className="assignment-meta">
          <span>
            <CalendarDays size={15} />
            Due: {formatDate(assignment.dueDate)}
          </span>

          <span>
            <Star size={15} />
            Total marks: {assignment.totalMarks ?? "—"}
          </span>
        </div>

        {assignment.submissionStatus === "pending" && (
          <div className="assignment-submit-area">
            {!showSubmitForm ? (
              <button
                type="button"
                className="inline-submit-button"
                onClick={() => {
                  setShowSubmitForm(true);
                  setSubmitError("");
                  setSubmitSuccess("");
                }}
              >
                Submit assignment
                <ArrowRight size={15} />
              </button>
            ) : (
              <form
                className="assignment-submit-form"
                onSubmit={handleSubmit}
              >
                <label htmlFor={`answer-${assignment._id}`}>
                  Your answer
                </label>

                <textarea
                  id={`answer-${assignment._id}`}
                  rows={4}
                  value={answerText}
                  onChange={(event) =>
                    setAnswerText(event.target.value)
                  }
                  placeholder="Write your answer here..."
                />

                <label htmlFor={`attachment-${assignment._id}`}>Attach a file (PDF, DOCX, PNG, JPEG or TXT; up to 3 MB)</label>
                <input
                  id={`attachment-${assignment._id}`}
                  type="file"
                  accept=".pdf,.docx,.png,.jpg,.jpeg,.txt"
                  onChange={(event) => setAttachment(event.target.files?.[0] || null)}
                />
                {attachment && <p className="assignment-attachment-name">Selected: {attachment.name}</p>}

                {submitError && (
                  <p className="assignment-submit-error">
                    {submitError}
                  </p>
                )}

                <div className="assignment-submit-actions">
                  <button
                    type="button"
                    className="assignment-cancel-button"
                    disabled={submitLoading}
                    onClick={() => {
                      setShowSubmitForm(false);
                      setSubmitError("");
                      setAttachment(null);
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="inline-submit-button"
                    disabled={submitLoading}
                  >
                    {submitLoading
                      ? "Submitting..."
                      : "Submit assignment"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {submitSuccess && (
          <p className="assignment-submit-success">
            {submitSuccess}
          </p>
        )}

        {assignment.feedback && (
          <div className="feedback-box">
            <strong>Teacher feedback</strong>
            <p>{assignment.feedback}</p>
          </div>
        )}
      </div>

      <div className="assignment-score">
        {assignment.marksAwarded !== null &&
          assignment.marksAwarded !== undefined ? (
          <>
            <strong>
              {assignment.marksAwarded}
              <span> / {assignment.totalMarks ?? "—"}</span>
            </strong>

            <small>Marks awarded</small>
          </>
        ) : (
          <small>
            {assignment.submissionStatus === "submitted"
              ? "Awaiting grading"
              : "No marks yet"}
          </small>
        )}
      </div>
    </article>
  );
}

// =====================================================
// MAIN STUDENT DASHBOARD
// =====================================================

function DashboardOverview({
  data,
  onNavigate,
  onSubmitAssignment,
}) {
  const profile = data.profile || {};
  const summary = data.summary || {};
  const attendance = data.attendance || {};

  const assignments = data.upcomingAssignments || [];
  const timetable = data.timetable || [];
  const materials = data.recentStudyMaterials || [];
  const results = data.recentExamResults || [];

  const percentage = Math.max(
    0,
    Math.min(100, Number(attendance.percentage || 0))
  );
  const totalClasses = attendance.totalClasses ?? 0;
  const attendanceStatuses = [
    { key: "present", label: "Present", value: attendance.present ?? 0 },
    { key: "absent", label: "Absent", value: attendance.absent ?? 0 },
    { key: "late", label: "Late", value: attendance.late ?? 0 },
    { key: "excused", label: "Excused", value: attendance.excused ?? 0 },
    { key: "half_day", label: "Half-day", value: attendance.half_day ?? 0 },
  ];

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">STUDENT PORTAL</p>

          <h1>
            Welcome back, {profile.name || "Student"}!
          </h1>

          <p className="page-subtitle">
            Here's your academic overview for the current term.
          </p>
        </div>

        <div className="academic-year-badge">
          <CalendarDays size={16} />
          Academic year {profile.academicYear || "—"}
        </div>
      </div>

      <div className="dashboard-top-grid">
        <section className="profile-overview-card">
          <div className="profile-overview-main">
            <div className="large-avatar">
              {getInitials(profile.name)}
            </div>

            <div className="profile-intro">
              <h2>{profile.name || "Student"}</h2>

              <p>
                <Mail size={15} />
                {profile.email || "No email available"}
              </p>
            </div>
          </div>

          <div className="profile-details-grid">
            <div className="profile-detail">
              <span className="detail-label">Admission No.</span>
              <strong>{profile.admissionNumber || "—"}</strong>
            </div>

            <div className="profile-detail">
              <span className="detail-label">Class</span>
              <strong>{profile.className || "—"}</strong>
            </div>

            <div className="profile-detail">
              <span className="detail-label">Section</span>
              <strong>{profile.section || "—"}</strong>
            </div>

            <div className="profile-detail">
              <span className="detail-label">Status</span>

              <span className="active-pill">
                <span />
                {profile.status || "Active"}
              </span>
            </div>
          </div>
        </section>

        <section className="stats-panel">
          <StatCard
            icon={FileText}
            label="Upcoming Assignments"
            value={summary.upcomingAssignments}
            color="blue"
          />

          <StatCard
            icon={Clock}
            label="Pending Assignments"
            value={summary.pendingAssignments}
            color="orange"
          />

          <StatCard
            icon={CalendarDays}
            label="Upcoming Exams"
            value={summary.upcomingExams}
            color="purple"
          />

          <StatCard
            icon={Trophy}
            label="Published Results"
            value={summary.publishedResults}
            color="blue"
          />
        </section>
      </div>

      <div className="dashboard-content-grid">
        <section className="content-card assignments-panel">
          <SectionHeading
            icon={FileText}
            title="Upcoming Assignments"
            action="View all"
            onAction={() => onNavigate("Assignments")}
          />

          {assignments.length > 0 ? (
            <div className="assignment-list">
              {assignments.slice(0, 3).map((assignment) => (
                <AssignmentCard
                  key={assignment._id}
                  assignment={assignment}
                  onSubmitAssignment={onSubmitAssignment}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="You're all caught up"
              description="Published assignments for your class will appear here."
            />
          )}
        </section>

        <section className="content-card attendance-panel">
          <SectionHeading
            icon={UserRound}
            title="Attendance"
            action="View details"
            onAction={() => onNavigate("Attendance")}
          />

          <div className="attendance-overview">
            <div className="attendance-chart">
              <div className="attendance-chart-summary">
                <div>
                  <span className="attendance-chart-label">Attendance rate</span>
                  <strong>{percentage}%</strong>
                </div>
                <span className="attendance-chart-description">
                  {attendance.present ?? 0} present of {totalClasses} classes
                </span>
              </div>

              <div
                className="attendance-progress-track"
                role="progressbar"
                aria-label="Attendance rate"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
              >
                <span
                  className="attendance-progress-fill"
                  style={{ width: `${percentage}%` }}
                />
              </div>

              <div className="attendance-chart-scale" aria-hidden="true">
                <span>0%</span>
                <span>100%</span>
              </div>
            </div>

            <div className="attendance-breakdown">
              {attendanceStatuses.map(({ key, label, value }) => (
                <div className="attendance-stat" key={key}>
                  <span className={`attendance-dot ${key}`} aria-hidden="true" />
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="content-card timetable-panel">
          <SectionHeading
            icon={CalendarCheck}
            title="Class Timetable"
            action="View full timetable"
            onAction={() => onNavigate("Timetable")}
          />

          {timetable.length > 0 ? (
            <div className="timetable-list">
              {timetable.slice(0, 3).map((item) => (
                <article className="timetable-item" key={item._id}>
                  <div className="timetable-day">
                    <strong>{item.dayOfWeek}</strong>
                    <span>{item.room || "Room not assigned"}</span>
                  </div>

                  <div className="timetable-subject">
                    <strong>{item.subjectId?.name || "Class"}</strong>
                    <span>
                      {item.teacherId?.name || "Teacher not assigned"}
                    </span>
                  </div>

                  <div className="timetable-time">
                    <Clock size={15} />
                    <span>
                      {formatTime(item.startTime)} –{" "}
                      {formatTime(item.endTime)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="No timetable yet"
              description="Your class schedule will appear here when it is published."
            />
          )}
        </section>

        <section className="content-card materials-panel">
          <SectionHeading
            icon={BookOpen}
            title="Recent Study Materials"
            action="View all"
            onAction={() => onNavigate("Study Materials")}
          />

          {materials.length > 0 ? (
            <div className="material-list">
              {materials.slice(0, 4).map((material) => (
                <article className="material-item" key={material._id}>
                  <div className="material-icon">
                    <BookOpenCheck size={21} />
                  </div>

                  <div className="material-info">
                    <strong>{material.title}</strong>
                    <span>
                      {material.subjectId?.name || "Study material"}
                    </span>
                  </div>

                  {material.fileUrl && (
                    <a
                      href={material.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="icon-link"
                      aria-label={`Open ${material.title}`}
                    >
                      <ExternalLink size={17} />
                    </a>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="No study materials available"
              description="Your teachers' published resources will appear here."
            />
          )}
        </section>

        <section className="content-card results-panel">
          <SectionHeading
            icon={Trophy}
            title="Recent Exam Results"
            action="View all"
            onAction={() => onNavigate("Exams & Results")}
          />

          {results.length > 0 ? (
            <div className="results-list">
              {results.map((result) => {
                const exam = result.examId || {};

                return (
                  <article className="result-item" key={result._id}>
                    <div className="result-icon">
                      <Trophy size={19} />
                    </div>

                    <div className="result-info">
                      <strong>{exam.title || "Examination"}</strong>
                      <span>
                        {exam.subjectId?.name || "Exam"} ·{" "}
                        {formatDate(exam.examDate)}
                      </span>
                    </div>

                    <strong className="result-marks">
                      {result.marksObtained ?? "—"}
                      <span> / {exam.totalMarks ?? "—"}</span>
                    </strong>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={FileText}
              title="No exam results available"
              description="Your results will appear here after they are published."
            />
          )}
        </section>
      </div>
    </>
  );
}

// =====================================================
// OTHER STUDENT PAGES
// =====================================================

function PageWrapper({ eyebrow, title, subtitle, children }) {
  return (
    <div className="simple-page-heading">
      <div className="page-heading page-heading-inner">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
      </div>

      <div className="page-body">{children}</div>
    </div>
  );
}

function AssignmentsPage({ data, onSubmitAssignment }) {
  const assignments = data.upcomingAssignments || [];

  return (
    <PageWrapper
      eyebrow="YOUR LEARNING"
      title="Assignments"
      subtitle="Track your work, deadlines, grades, and teacher feedback."
    >
      {assignments.length ? (
        <div className="page-card-list">
          {assignments.map((assignment) => (
            <AssignmentCard
              key={assignment._id}
              assignment={assignment}
              onSubmitAssignment={onSubmitAssignment}
            />
          ))}
        </div>
      ) : (
        <section className="content-card">
          <EmptyState
            icon={ClipboardList}
            title="No assignments available"
            description="Published assignments will appear here."
          />
        </section>
      )}
    </PageWrapper>
  );
}

function ExamsPage({ data }) {
  const exams = data.upcomingExams || [];
  const results = data.recentExamResults || [];

  return (
    <PageWrapper
      eyebrow="ACADEMIC PERFORMANCE"
      title="Exams & Results"
      subtitle="Check upcoming examinations and review published marks."
    >
      <section className="content-card standalone-card">
        <SectionHeading icon={CalendarDays} title="Upcoming Exams" />

        {exams.length ? (
          <div className="simple-list">
            {exams.map((exam) => (
              <article className="simple-list-item" key={exam._id}>
                <CalendarDays size={20} />

                <div>
                  <strong>{exam.title}</strong>
                  <span>
                    {exam.subjectId?.name || "Subject"} ·{" "}
                    {formatDate(exam.examDate)}
                  </span>
                </div>

                <span className="neutral-pill">
                  {exam.totalMarks} marks
                </span>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={CalendarDays}
            title="No upcoming exams"
            description="Your scheduled exams will appear here."
          />
        )}
      </section>

      <section className="content-card standalone-card">
        <SectionHeading icon={Trophy} title="Published Results" />

        {results.length ? (
          <div className="simple-list">
            {results.map((result) => (
              <article className="simple-list-item" key={result._id}>
                <Trophy size={20} />

                <div>
                  <strong>
                    {result.examId?.title || "Exam result"}
                  </strong>
                  <span>
                    {result.examId?.subjectId?.name || "Subject"}
                  </span>
                </div>

                <strong>
                  {result.marksObtained} /{" "}
                  {result.examId?.totalMarks}
                </strong>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={FileText}
            title="No published results"
            description="Results will be visible after your teachers publish them."
          />
        )}
      </section>
    </PageWrapper>
  );
}

function MaterialsPage({ data, token, onError }) {
  const materials = data.recentStudyMaterials || [];

  return (
    <PageWrapper
      eyebrow="LEARNING RESOURCES"
      title="Study Materials"
      subtitle="Access resources published for your class and subjects."
    >
      {materials.length ? (
        <div className="page-card-list">
          {materials.map((material) => (
            <article
              className="content-card material-page-card"
              key={material._id}
            >
              <div className="material-icon">
                <BookOpen size={23} />
              </div>

              <div className="material-info">
                <strong>{material.title}</strong>
                <span>
                  {material.subjectId?.name ||
                    material.resourceType ||
                    "Resource"}
                </span>
                <p>
                  {material.description || "No description provided."}
                </p>
              </div>

              <StudyMaterialResource
                material={material}
                token={token}
                className="primary-link-button"
                onError={onError}
              />
            </article>
          ))}
        </div>
      ) : (
        <section className="content-card">
          <EmptyState
            icon={BookOpen}
            title="No study materials available"
            description="Published notes, documents, and links will appear here."
          />
        </section>
      )}
    </PageWrapper>
  );
}

function AttendancePage({ data }) {
  const attendance = data.attendance || {};

  const percentage = Math.min(
    100,
    Math.max(0, Number(attendance.percentage || 0))
  );

  const stats = [
    ["Total classes", attendance.totalClasses ?? 0],
    ["Present", attendance.present ?? 0],
    ["Absent", attendance.absent ?? 0],
    ["Late", attendance.late ?? 0],
    ["Excused", attendance.excused ?? 0],
    ["Half-day", attendance.half_day ?? 0],
  ];

  return (
    <PageWrapper
      eyebrow="ATTENDANCE OVERVIEW"
      title="Attendance"
      subtitle="Monitor your attendance record for the current academic year."
    >
      <section className="content-card attendance-detail-card">
        <div
          className="attendance-ring attendance-ring-large"
          style={{
            background: `conic-gradient(#3379ea ${percentage * 3.6
              }deg, #e8edf5 0deg)`,
          }}
        >
          <div className="attendance-ring-inner">
            <strong>{percentage}%</strong>
            <span>Attendance rate</span>
          </div>
        </div>

        <div className="attendance-detail-stats">
          {stats.map(([label, value]) => (
            <div className="attendance-detail-stat" key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </section>

      <p className="page-note">
        Attendance is calculated from the records currently available for
        your student profile.
      </p>
    </PageWrapper>
  );
}

function TimetablePage({ data }) {
  const timetable = data.timetable || [];

  return (
    <PageWrapper
      eyebrow="CLASS SCHEDULE"
      title="Timetable"
      subtitle="Your published class and section timetable."
    >
      {timetable.length ? (
        <div className="content-card timetable-full-list">
          <button type="button" className="secondary-button" onClick={() => { const rows = timetable.map(item => `<tr><td>${item.dayOfWeek}</td><td>${item.startTime}–${item.endTime}</td><td>${item.subjectId?.name || "Class"}</td><td>${item.room || "—"}</td></tr>`).join(""); const w=window.open("","_blank","width=900,height=700"); if(!w)return; w.document.write(`<html><head><title>Student Timetable</title><style>body{font-family:Arial;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #aaa;padding:9px;text-align:left}</style></head><body><h1>Student Timetable</h1><table><tr><th>Day</th><th>Time</th><th>Subject</th><th>Room</th></tr>${rows}</table></body></html>`); w.document.close(); w.print(); }}>Download / Print PDF</button>
          {timetable.map((item) => (
            <article className="timetable-item" key={item._id}>
              <div className="timetable-day">
                <strong>{item.dayOfWeek}</strong>
                <span>{item.room || "Room not assigned"}</span>
              </div>

              <div className="timetable-subject">
                <strong>{item.subjectId?.name || "Class"}</strong>
                <span>{item.room || "Room not assigned"}</span>
              </div>

              <div className="timetable-time">
                <Clock size={15} />
                <span>
                  {formatTime(item.startTime)} –{" "}
                  {formatTime(item.endTime)}
                </span>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="content-card">
          <EmptyState
            icon={CalendarDays}
            title="No timetable available"
            description="Your timetable will appear here when it is published."
          />
        </section>
      )}
    </PageWrapper>
  );
}

function ProfilePage({ data }) {
  const profile = data.profile || {};

  const fields = [
    ["Full name", profile.name],
    ["Email address", profile.email],
    ["Login ID", profile.loginId],
    ["Admission number", profile.admissionNumber],
    ["Class", profile.className],
    ["Section", profile.section],
    ["Academic year", profile.academicYear],
    ["Account status", profile.status],
  ];

  return (
    <PageWrapper
      eyebrow="STUDENT INFORMATION"
      title="My Profile"
      subtitle="Review the student information currently recorded by your school."
    >
      <section className="content-card profile-page-card">
        <div className="profile-page-heading">
          <div className="large-avatar">
            {getInitials(profile.name)}
          </div>

          <div>
            <h2>{profile.name || "Student"}</h2>
            <p>{profile.email || "No email available"}</p>
          </div>

          <span className="active-pill">
            <span />
            {profile.status || "Active"}
          </span>
        </div>

        <div className="profile-page-fields">
          {fields.map(([label, value]) => (
            <div className="profile-page-field" key={label}>
              <span>{label}</span>
              <strong>{value || "—"}</strong>
            </div>
          ))}
        </div>
      </section>
    </PageWrapper>
  );
}

function ProgressCardPage({ data }) {
  const results = data?.recentExamResults || [];
  const attendance = data?.attendance || {};
  const scoredResults = results.filter((result) => Number.isFinite(Number(result.marksObtained)) && Number(result.examId?.totalMarks) > 0);
  const totalObtained = scoredResults.reduce((sum, result) => sum + Number(result.marksObtained), 0);
  const totalPossible = scoredResults.reduce((sum, result) => sum + Number(result.examId?.totalMarks || 0), 0);
  const average = totalPossible > 0 ? Math.round((totalObtained / totalPossible) * 100) : null;
  const gradeFor = (percent) => percent >= 90 ? "A+" : percent >= 80 ? "A" : percent >= 70 ? "B" : percent >= 60 ? "C" : percent >= 50 ? "D" : "Needs improvement";

  return (
    <PageWrapper eyebrow="ACADEMIC PERFORMANCE" title="Progress Card" subtitle="Review your published results and attendance summary.">
      <div className="progress-card-summary">
        <article className="content-card progress-stat"><span>Overall score</span><strong>{average === null ? "—" : `${average}%`}</strong><small>{average === null ? "No published marks yet" : `Current grade: ${gradeFor(average)}`}</small></article>
        <article className="content-card progress-stat"><span>Attendance</span><strong>{Number(attendance.percentage || 0)}%</strong><small>{attendance.present ?? 0} present · {attendance.absent ?? 0} absent</small></article>
        <article className="content-card progress-stat"><span>Published results</span><strong>{scoredResults.length}</strong><small>Examinations with marks</small></article>
      </div>
      <section className="content-card progress-results-card">
        <SectionHeading icon={Trophy} title="Subject and examination results" />
        {scoredResults.length ? (
          <div className="table-responsive"><table className="progress-results-table"><thead><tr><th>Examination</th><th>Subject</th><th>Date</th><th>Score</th><th>Grade</th></tr></thead><tbody>
            {scoredResults.map((result) => { const maximum = Number(result.examId?.totalMarks || 0); const score = maximum > 0 ? Math.round(Number(result.marksObtained) / maximum * 100) : 0; return <tr key={result._id}><td>{result.examId?.title || "Examination"}</td><td>{result.examId?.subjectId?.name || "—"}</td><td>{formatDate(result.examId?.examDate)}</td><td>{result.marksObtained} / {maximum} ({score}%)</td><td><span className="progress-grade-pill">{gradeFor(score)}</span></td></tr>; })}
          </tbody></table></div>
        ) : <EmptyState icon={Trophy} title="No results published yet" description="Once your examinations are marked and published, your progress card will appear here." />}
      </section>
    </PageWrapper>
  );
}

// =====================================================
// STUDENT LOGIN SCREEN
// =====================================================

function LoginScreen({ onLogin, onVerifyOtp, loading, error }) {
  const resetToken = new URLSearchParams(window.location.search).get("resetToken") || "";
  const activationToken = new URLSearchParams(window.location.search).get("activateToken") || "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState(activationToken ? "activate" : resetToken ? "reset" : "login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [otp, setOtp] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    const result = await onLogin({ email: email.trim(), password });
    if (result?.otpRequired) { if (result.otpEmail) setEmail(result.otpEmail); setMode("otp"); setMessage("A six-digit verification code has been sent to your registered email."); setActionError(""); }
  }

  async function handleActivateAccount(event) {
    event.preventDefault();
    setMessage(""); setActionError("");
    if (password.length < 8 || password !== confirmPassword) { setActionError(password.length < 8 ? "Use at least 8 characters." : "The passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await axios.post(`${API_BASE}/auth/activate-account`, { token: activationToken, password });
      setMessage(response.data?.message || "Account activated. You can now sign in.");
      setPassword(""); setConfirmPassword(""); setMode("login");
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (requestError) { setActionError(requestError.response?.data?.message || "Unable to activate this account."); }
    finally { setBusy(false); }
  }

  async function handleRequestActivation(event) {
    event.preventDefault(); setBusy(true); setMessage(""); setActionError("");
    try { const response = await axios.post(`${API_BASE}/auth/request-activation`, { email: email.trim() }); setMessage(response.data?.message || "If an account is awaiting activation, a link will be sent."); }
    catch (requestError) { setActionError(requestError.response?.data?.message || "Unable to request an activation link."); }
    finally { setBusy(false); }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault(); setBusy(true); setActionError(""); setMessage("");
    const result = await onVerifyOtp({ email: email.trim(), otp });
    if (!result?.success) setActionError(result?.message || "Unable to verify the code.");
    setBusy(false);
  }

  async function handleForgotPassword(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setActionError("");

    try {
      const response = await axios.post(`${API_BASE}/auth/forgot-password`, {
        email: email.trim(),
      });
      setMessage(response.data?.message || "If an active account exists, a reset link will be sent.");
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Unable to request a password reset. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setMessage("");
    setActionError("");

    if (password.length < 8) {
      setActionError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setActionError("The passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const response = await axios.post(`${API_BASE}/auth/reset-password`, {
        token: resetToken,
        password,
      });
      setMessage(response.data?.message || "Password reset successfully. Please sign in.");
      setPassword("");
      setConfirmPassword("");
      setMode("login");
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Unable to reset the password. Request a new link.");
    } finally {
      setBusy(false);
    }
  }

  const showAuxMessage = message || actionError;

  return (
    <main className="login">
      <a className="skip-link" href="#login-form">Skip to sign in</a>
      <section className="login-decoration">
        <div className="login-brand">
          <div className="brand-logo"><BookOpenCheck size={27} /></div>
          <div><strong>School Management</strong><span>School Portal</span></div>
        </div>

        <div className="login-hero">
          <span className="hero-kicker"><span className="hero-kicker-dot" /> YOUR SCHOOL, CONNECTED</span>
          <h1>Your school day,<br /><span>all in one place.</span></h1>
          <p>Access the classes, records, updates, and daily tools that matter to your role.</p>
          <div className="login-feature">
            <div className="login-feature-icon"><CalendarCheck size={22} /></div>
            <div><strong>One secure school portal.</strong><span>Open the workspace for your account.</span></div>
          </div>
        </div>

        <div className="login-decoration-footer"><GraduationCap size={19} /><span>For every member of your school community.</span></div>
      </section>

      <section className="login-form-side">
        <div className="login-form-wrap" id="login-form" tabIndex={-1}>
          <div className="login-mobile-brand">
            <div className="brand-logo"><BookOpenCheck size={25} /></div>
            <div><strong>School Management</strong><span>School Portal</span></div>
          </div>

          <div className="login-heading">
            <p className="eyebrow">SCHOOL ACCOUNT ACCESS</p>
            <h2>{mode === "reset" || mode === "activate" ? "Set a password" : mode === "forgot" ? "Reset your password" : mode === "activationRequest" ? "Activate your account" : mode === "otp" ? "Verify your email" : "Welcome back"}</h2>
            <p>{mode === "reset" || mode === "activate" ? "Choose a strong password for your account." : mode === "forgot" ? "We'll email a secure reset link if your account is active." : mode === "activationRequest" ? "Enter the email address registered by your institution." : mode === "otp" ? `Enter the code sent to ${email}.` : "Sign in to open the portal assigned to your account."}</p>
          </div>

          {mode === "login" && (
            <form className="login-form" onSubmit={handleSubmit}>
              <label htmlFor="student-email">Email address / Login ID</label>
              <div className="input-wrap">
                <Mail size={18} />
                <input id="student-email" type="text" placeholder="Email address or Login ID" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
              </div>

              <div className="login-password-label-row">
                <label htmlFor="student-password">Password</label>
                <button className="login-link-button" type="button" onClick={() => { setMode("forgot"); setMessage(""); setActionError(""); }}>Forgot password?</button>
              </div>
              <div className="input-wrap">
                <LockKeyhole size={18} />
                <input id="student-password" type={showPassword ? "text" : "password"} placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
                <button className="password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} title={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {error && <div className="form-error" role="alert">{error}</div>}
              {message && <div className="login-inline-success" role="status">{message}</div>}

              <button className="login-submit" disabled={loading} type="submit">
                {loading ? "Signing in..." : "Sign in to portal"}
                {!loading && <ArrowRight size={18} />}
              </button>
              <button className="login-link-button login-back-button" type="button" onClick={() => { setMode("activationRequest"); setMessage(""); setActionError(""); }}>Activate account / Create password</button>
            </form>
          )}

          {mode === "activationRequest" && (
            <form className="login-form" onSubmit={handleRequestActivation}>
              <label htmlFor="activation-email">Registered email address</label>
              <div className="input-wrap"><Mail size={18} /><input id="activation-email" type="email" placeholder="name@school.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
              {showAuxMessage && <div className={actionError ? "form-error" : "login-inline-success"} role={actionError ? "alert" : "status"}>{showAuxMessage}</div>}
              <button className="login-submit" disabled={busy} type="submit">{busy ? "Sending link..." : "Send activation link"}{!busy && <ArrowRight size={18} />}</button>
              <button className="login-link-button login-back-button" type="button" onClick={() => { setMode("login"); setMessage(""); setActionError(""); }}>Back to sign in</button>
            </form>
          )}

          {mode === "otp" && (
            <form className="login-form" onSubmit={handleVerifyOtp}>
              <label htmlFor="login-otp">Six-digit email verification code</label>
              <div className="input-wrap"><LockKeyhole size={18} /><input id="login-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} required /></div>
              {showAuxMessage && <div className={actionError ? "form-error" : "login-inline-success"} role={actionError ? "alert" : "status"}>{showAuxMessage}</div>}
              <button className="login-submit" disabled={busy || otp.length !== 6} type="submit">{busy ? "Verifying..." : "Verify and sign in"}{!busy && <ArrowRight size={18} />}</button>
              <button className="login-link-button login-back-button" type="button" onClick={() => { setMode("login"); setOtp(""); setPassword(""); setMessage(""); setActionError(""); }}>Back to sign in</button>
            </form>
          )}

          {mode === "forgot" && (
            <form className="login-form" onSubmit={handleForgotPassword}>
              <label htmlFor="reset-email">Account email address</label>
              <div className="input-wrap"><Mail size={18} /><input id="reset-email" type="email" placeholder="name@school.com" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></div>
              {showAuxMessage && <div className={actionError ? "form-error" : "login-inline-success"} role={actionError ? "alert" : "status"}>{showAuxMessage}</div>}
              <button className="login-submit" disabled={busy} type="submit">{busy ? "Sending link..." : "Send reset link"}{!busy && <ArrowRight size={18} />}</button>
              <button className="login-link-button login-back-button" type="button" onClick={() => { setMode("login"); setMessage(""); setActionError(""); }}>Back to sign in</button>
            </form>
          )}

          {(mode === "reset" || mode === "activate") && (
            <form className="login-form" onSubmit={mode === "activate" ? handleActivateAccount : handleResetPassword}>
              {mode === "reset" && !resetToken && <div className="form-error" role="alert">This reset link is missing or invalid. Request a new password reset link.</div>}
              {mode === "activate" && !activationToken && <div className="form-error" role="alert">This activation link is missing or invalid. Contact the school office.</div>}
              <label htmlFor="reset-new-password">New password</label>
              <div className="input-wrap"><LockKeyhole size={18} /><input id="reset-new-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} required /><button className="password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
              <label htmlFor="reset-confirm-password">Confirm new password</label>
              <div className="input-wrap"><LockKeyhole size={18} /><input id="reset-confirm-password" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} required /></div>
              {showAuxMessage && <div className={actionError ? "form-error" : "login-inline-success"} role={actionError ? "alert" : "status"}>{showAuxMessage}</div>}
              <button className="login-submit" disabled={busy || (mode === "activate" ? !activationToken : !resetToken)} type="submit">{busy ? "Saving password..." : mode === "activate" ? "Activate account" : "Update password"}{!busy && <ArrowRight size={18} />}</button>
              <button className="login-link-button login-back-button" type="button" onClick={() => { setMode("login"); window.history.replaceState({}, document.title, window.location.pathname); setMessage(""); setActionError(""); }}>Back to sign in</button>
            </form>
          )}

          <div className="login-security-note"><LockKeyhole size={15} /><span>Your account is protected by secure authentication.</span></div>
          {mode === "login" && <p className="login-help">Having trouble signing in? Contact your school administrator.</p>}
        </div>
      </section>
    </main>
  );
}

// =====================================================
// MAIN APPLICATION
// =====================================================

function App() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem(TOKEN_KEY) || ""
  );
  const [userRole, setUserRole] = useState(
    () => sessionStorage.getItem(ROLE_KEY) || "student"
  );

  const [dashboard, setDashboard] = useState(null);
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [loading, setLoading] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [error, setError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useLayoutEffect(() => {
    const expireSession = () => {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      sessionStorage.removeItem(ROLE_KEY);
      window.dispatchEvent(new Event("school-auth-expired"));
    };
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      async (requestError) => {
        const original = requestError.config;
        const requestUrl = String(original?.url || "");
        if (requestError.response?.status !== 401 || !original || original._refreshRetry || requestUrl.includes("/auth/login") || requestUrl.includes("/auth/refresh")) {
          return Promise.reject(requestError);
        }
        const refreshToken = sessionStorage.getItem(REFRESH_TOKEN_KEY);
        if (!refreshToken) {
          expireSession();
          return Promise.reject(requestError);
        }
        original._refreshRetry = true;
        try {
          if (!refreshInFlight) {
            refreshInFlight = axios.post(`${API_BASE}/auth/refresh`, { refreshToken }).then((response) => {
              const payload = response.data?.data ?? response.data;
              if (!payload?.token || !payload?.refreshToken) throw new Error("Session refresh response is incomplete.");
              sessionStorage.setItem(TOKEN_KEY, payload.token);
              sessionStorage.setItem(REFRESH_TOKEN_KEY, payload.refreshToken);
              setToken(payload.token);
              return payload.token;
            }).finally(() => { refreshInFlight = null; });
          }
          const nextToken = await refreshInFlight;
          original.headers = { ...(original.headers || {}), Authorization: `Bearer ${nextToken}` };
          return axios(original);
        } catch (refreshError) {
          expireSession();
          return Promise.reject(refreshError);
        }
      }
    );
    const onExpired = () => { setToken(""); setUserRole("student"); setDashboard(null); setError("Your session expired. Please sign in again."); };
    window.addEventListener("school-auth-expired", onExpired);
    return () => { axios.interceptors.response.eject(interceptorId); window.removeEventListener("school-auth-expired", onExpired); };
  }, []);

  async function loadDashboard(authToken = token) {
    if (!authToken) return;

    setLoading(true);
    setError("");

    try {
      const response = await axios.get(
        `${API_BASE}/student/dashboard`,
        {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );

      setDashboard(response.data?.data ?? response.data);
    } catch (requestError) {
      const status = requestError.response?.status;

      const message =
        requestError.response?.data?.message ||
        "Could not load your dashboard. Check your backend connection.";

      setError(
        status === 403
          ? "This account does not have student access. Please sign in with a student account."
          : message
      );

      if (status === 401) {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(REFRESH_TOKEN_KEY);
        setToken("");
        setDashboard(null);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token && userRole === "student") {
      loadDashboard(token);
    }
    // The dashboard is loaded when the token or role changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, userRole]);

  async function handleLogin(credentials) {
    setLoginLoading(true);
    setError("");

    try {
      const response = await axios.post(`${API_BASE}/auth/login`, credentials);

      const payload = response.data?.data ?? response.data;
      if (payload?.otpRequired) return { success: true, otpRequired: true, otpEmail: payload.otpEmail };
      const authToken =
        payload?.token ||
        payload?.accessToken ||
        payload?.jwt ||
        response.data?.token ||
        response.data?.accessToken;

      const account =
        payload?.user ||
        payload?.account ||
        response.data?.user ||
        response.data?.account;

      const role =
        account?.role ||
        payload?.role ||
        response.data?.role;

      if (!authToken) {
        throw new Error(
          "The login response did not include a token. Check your backend login response."
        );
      }

      const normalizedRole = String(role || "").toLowerCase();

      if (
        ![
          "student",
          "teacher",
          "admin",
          "principal",
          "parent",
          "hr",
          "clerk",
        ].includes(normalizedRole)
      ) {
        throw new Error(
          "The account role could not be identified, or this portal does not support that role yet."
        );
      }

      sessionStorage.setItem(TOKEN_KEY, authToken);
      if (payload?.refreshToken) sessionStorage.setItem(REFRESH_TOKEN_KEY, payload.refreshToken);
      sessionStorage.setItem(ROLE_KEY, normalizedRole);

      setUserRole(normalizedRole);
      setDashboard(null);
      setActiveTab("Dashboard");
      setMobileMenuOpen(false);
      setToken(authToken);
      return { success: true };
    } catch (loginError) {
      const message = loginError.response?.data?.message || loginError.message || "Unable to sign in. Please check your credentials.";
      setError(message);
      return { success: false, message };
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleVerifyOtp(credentials) {
    try {
      const response = await axios.post(`${API_BASE}/auth/verify-login-otp`, credentials);
      const payload = response.data?.data ?? response.data;
      if (!payload?.token || !payload?.user?.role) throw new Error("The verification response is incomplete.");
      const normalizedRole = String(payload.user.role).toLowerCase();
      sessionStorage.setItem(TOKEN_KEY, payload.token);
      if (payload.refreshToken) sessionStorage.setItem(REFRESH_TOKEN_KEY, payload.refreshToken);
      sessionStorage.setItem(ROLE_KEY, normalizedRole);
      setUserRole(normalizedRole); setDashboard(null); setActiveTab("Dashboard"); setMobileMenuOpen(false); setToken(payload.token); setError("");
      return { success: true };
    } catch (verificationError) {
      return { success: false, message: verificationError.response?.data?.message || verificationError.message || "Unable to verify the code." };
    }
  }

  // Submit text and/or an attachment through the authenticated API.
  async function handleAssignmentSubmit(assignmentId, answerText, attachment = null) {
    let fileData = "";
    if (attachment) {
      fileData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read the selected file."));
        reader.readAsDataURL(attachment);
      });
    }

    const response = await axios.post(
      `${API_BASE}/assignments/${assignmentId}/submissions`,
      { answerText, ...(attachment ? { fileName: attachment.name, fileMimeType: attachment.type, fileData } : {}) },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.data?.success === false) {
      throw new Error(
        response.data.message || "Assignment submission failed."
      );
    }

    await loadDashboard(token);

    return response.data;
  }

  async function handleLogout() {
    const currentToken = sessionStorage.getItem(TOKEN_KEY);
    try { if (currentToken) await axios.post(`${API_BASE}/auth/logout`, {}, { headers: { Authorization: `Bearer ${currentToken}` } }); } catch { /* Local sign-out still completes if the API is unavailable. */ }
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(ROLE_KEY);
    setUserRole("student");
    setToken("");
    setDashboard(null);
    setActiveTab("Dashboard");
    setError("");
    setMobileMenuOpen(false);
  }

  function navigateTo(label) {
    setActiveTab(label);
    setMobileMenuOpen(false);
    setError("");
  }

  if (window.location.pathname.startsWith("/verify-certificate/")) {
    return <CertificateVerificationPage />;
  }

  if (!token) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        onVerifyOtp={handleVerifyOtp}
        loading={loginLoading}
        error={error}
      />
    );
  }

  if (userRole === "teacher") {
    return (
      <TeacherDashboard token={token} onLogout={handleLogout} />
    );
  }

  if (userRole === "principal") {
    return <PrincipalDashboard token={token} onLogout={handleLogout} />;
  }

  if (userRole === "parent") {
    return <ParentDashboard token={token} onLogout={handleLogout} />;
  }

  if (userRole === "hr" || userRole === "clerk") {
    return (
      <StaffDashboard
        token={token}
        role={userRole}
        onLogout={handleLogout}
      />
    );
  }

  if (userRole === "admin") {
    return (
      <AdminDashboard
        token={token}
        role={userRole}
        onLogout={handleLogout}
      />
    );
  }

  const profile = dashboard?.profile || {};
  const name = profile.name || "Student";

  let pageContent = null;

  if (activeTab === "Fees & Payments") {
    pageContent = <StudentFeesPage token={token} />;
  } else if (activeTab === "Certificates") {
    pageContent = <StudentCertificatesPage token={token} />;
  } else if (activeTab === "AI Learning Assistant") {
    pageContent = <AiAssistantPage token={token} role="student" />;
  } else if (activeTab === "Progress Card") {
    pageContent = <ProgressCardPage data={dashboard} />;
  } else if (dashboard) {
    switch (activeTab) {
      case "Assignments":
        pageContent = (
          <AssignmentsPage
            data={dashboard}
            onSubmitAssignment={handleAssignmentSubmit}
          />
        );
        break;

      case "Exams & Results":
        pageContent = <ExamsPage data={dashboard} />;
        break;

      case "Study Materials":
        pageContent = (
          <MaterialsPage
            data={dashboard}
            token={token}
            onError={setError}
          />
        );
        break;

      case "Attendance":
        pageContent = <AttendancePage data={dashboard} />;
        break;

      case "Timetable":
        pageContent = <TimetablePage data={dashboard} />;
        break;

      case "Profile":
        pageContent = <ProfilePage data={dashboard} />;
        break;

      default:
        pageContent = (
          <DashboardOverview
            data={dashboard}
            onNavigate={navigateTo}
            onSubmitAssignment={handleAssignmentSubmit}
          />
        );
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      {mobileMenuOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""
          }`}
      >
        <div className="brand">
          <div className="brand-logo">
            <BookOpenCheck size={27} />
          </div>

          <div className="brand-text">
            <strong>
              <span>School</span> Management
            </strong>
            <small>Student Portal</small>
          </div>

          <button
            className="sidebar-close"
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <div className="sidebar-caption">MENU</div>

        <nav className="sidebar-nav">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${activeTab === label ? "nav-item-active" : ""
                }`}
              type="button"
              onClick={() => navigateTo(label)}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>

              {activeTab === label && (
                <span className="nav-active-mark" />
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-academic">
            <div className="academic-icon">
              <GraduationCap size={21} />
            </div>

            <div>
              <span>Academic year</span>
              <strong>{profile.academicYear || "—"}</strong>
            </div>
          </div>

          <div className="sidebar-account">
            <div className="small-avatar">{getInitials(name)}</div>

            <div className="sidebar-account-info">
              <strong>{name}</strong>
              <span>Student account</span>
            </div>

            <button
              className="logout-icon-button"
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button"
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </button>

            <div className="breadcrumb">
              <span>Student Portal</span>
              <span className="breadcrumb-separator">/</span>
              <strong>{activeTab}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <div className="connected-indicator">
              <span />
              Live account
            </div>

            <button
              className="topbar-icon-button"
              type="button"
              onClick={() => loadDashboard(token)}
              aria-label="Refresh dashboard"
              title="Refresh dashboard"
            >
              <RefreshCw size={18} />
            </button>

            <div className="topbar-profile">
              <div className="small-avatar">{getInitials(name)}</div>

              <div className="topbar-profile-info">
                <strong>{name}</strong>
                <span>Student</span>
              </div>
            </div>

            <button
              className="topbar-icon-button"
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <main className="main-content" id="main-content" tabIndex={-1}>
          {[
            "Fees & Payments",
            "Certificates",
            "AI Learning Assistant",
            "Progress Card",
          ].includes(activeTab) ? (
            pageContent
          ) : loading && !dashboard ? (
            <div className="loading-state">
              <div className="loading-spinner" />
              <strong>Loading your dashboard</strong>
              <p>Retrieving your latest academic information.</p>
            </div>
          ) : error ? (
            <section className="content-card error-state-card">
              <div className="error-state-icon">
                <RefreshCw size={24} />
              </div>

              <h2>We couldn't load that data</h2>
              <p>{error}</p>

              <button
                className="primary-button"
                type="button"
                onClick={() => loadDashboard(token)}
              >
                <RefreshCw size={16} />
                Try again
              </button>

              <button
                className="secondary-button"
                type="button"
                onClick={handleLogout}
              >
                Sign in again
              </button>
            </section>
          ) : dashboard ? (
            pageContent
          ) : (
            <div className="loading-state">
              <div className="loading-spinner" />
              <strong>Getting things ready</strong>
            </div>
          )}

          {dashboard && !error && (
            <footer className="app-footer">
              <span>School Management System</span>

              <span>
                <span className="footer-status-dot" />
                Your dashboard is connected to the school API
              </span>
            </footer>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;