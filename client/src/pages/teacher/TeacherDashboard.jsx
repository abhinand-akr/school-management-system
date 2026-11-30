import { useEffect, useState } from "react";
import axios from "axios";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  ClipboardList,
  CalendarDays,
  Clock,
  LogOut,
  RefreshCw,
  CheckCircle2,
  FileText,
  Menu,
  X,
  AlertCircle,
  BookOpenCheck,
  ArrowRight,
  ClipboardCheck,
  Save,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wallet,
} from "lucide-react";
import "./TeacherDashboard.css";
import AiAssistantPage from "../AiAssistantPage";
import ProgramExpenses from "../../components/ProgramExpenses";
import MyProfile from "../../components/MyProfile";
import TimetableManager from "../../components/TimetableManager";
import StudyMaterialsManager from "../../components/StudyMaterialsManager";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "My Students", icon: Users },
  { label: "Assignments", icon: ClipboardList },
  { label: "My Subjects", icon: BookOpen },
  { label: "Study Materials", icon: BookOpen },
  { label: "Attendance", icon: ClipboardCheck },
  { label: "Exams & Results", icon: GraduationCap },
  { label: "Timetable", icon: CalendarDays },
  { label: "My Attendance", icon: Clock },
  { label: "Attendance Regularization", icon: CalendarDays },
  { label: "Program Expenses", icon: Wallet },
  { label: "Leave Management", icon: CalendarDays },
  { label: "AI Assistant", icon: Sparkles },
  { label: "Profile", icon: UserRound },
];

const attendanceStatuses = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "late", label: "Late" },
  { value: "excused", label: "Excused" },
  { value: "half_day", label: "Half-day" },
];

const examTypes = [
  { value: "unit_test", label: "Unit Test" },
  { value: "midterm", label: "Midterm" },
  { value: "final", label: "Final Examination" },
  { value: "practical", label: "Practical" },
  { value: "other", label: "Other" },
];

function getLocalDate() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getInitials(name = "Teacher") {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "T"
  );
}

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
  if (!value) return "—";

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

function formatExamType(value) {
  return (
    examTypes.find((type) => type.value === value)?.label ||
    value ||
    "Examination"
  );
}

function getId(value) {
  return String(value?._id || value || "");
}

function EmptyState({ title, description }) {
  return (
    <div className="teacher-empty-state">
      <BookOpenCheck size={30} />
      <strong>{title}</strong>
      <p>{description}</p>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <article className={`teacher-stat-card teacher-stat-${color}`}>
      <div className="teacher-stat-icon">
        <Icon size={20} />
      </div>

      <span>{label}</span>
      <strong>{value ?? 0}</strong>
    </article>
  );
}

function TeacherPage({ title, subtitle, children }) {
  return (
    <div className="teacher-page-container">
      <div className="teacher-page-heading">
        <div>
          <p className="teacher-eyebrow">TEACHER WORKSPACE</p>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
      </div>

      <section className="teacher-panel teacher-page-panel">
        {children}
      </section>
    </div>
  );
}

function SubmissionCard({
  token,
  submission,
  gradeForm,
  isGrading,
  onChange,
  onSubmit,
}) {
  const student = submission.studentId || {};
  const assignment = submission.assignmentId || {};
  const maximumMarks = Number(assignment.totalMarks || 0);

  async function downloadAttachment() {
    try {
      const response = await axios.get(`${API_BASE}/assignments/submissions/${submission._id}/file`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = submission.fileName || "assignment-submission";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (error) {
      window.alert(error.response?.data?.message || "Unable to download this attachment.");
    }
  }

  return (
    <article className="teacher-submission-card">
      <div className="teacher-submission-heading">
        <div className="teacher-student-avatar">
          {getInitials(student.user?.name)}
        </div>

        <div className="teacher-submission-student">
          <strong>{student.user?.name || "Student"}</strong>
          <span>
            {student.admissionNumber || "No admission number"}
          </span>
        </div>

        <span className="teacher-submitted-badge">
          <CheckCircle2 size={13} />
          Submitted
        </span>
      </div>

      <div className="teacher-submission-assignment">
        <span>Assignment</span>
        <strong>{assignment.title || "Assignment"}</strong>
        <small>
          {assignment.subjectId?.name || "Subject"} · Maximum{" "}
          {maximumMarks} marks
        </small>
      </div>

      <div className="teacher-answer-box">
        <span>Student's answer</span>
        <p>{submission.answerText || "No text answer provided."}</p>
      </div>

      {submission.fileName && (
        <div className="teacher-submission-attachment">
          <FileText size={16} />
          <span>{submission.fileName}</span>
          <button type="button" onClick={downloadAttachment}>Download attachment</button>
        </div>
      )}

      <div className="teacher-submission-date">
        <Clock size={14} />
        Submitted {formatDate(submission.submittedAt)}
      </div>

      <form
        className="teacher-grade-form"
        onSubmit={(event) => onSubmit(event, submission)}
      >
        <div className="teacher-form-group">
          <label htmlFor={`marks-${submission._id}`}>
            Marks (out of {maximumMarks})
          </label>

          <input
            id={`marks-${submission._id}`}
            type="number"
            min="0"
            max={maximumMarks}
            step="any"
            required
            value={gradeForm.marksAwarded}
            onChange={(event) =>
              onChange(
                submission._id,
                "marksAwarded",
                event.target.value
              )
            }
            placeholder="Enter marks"
          />
        </div>

        <div className="teacher-form-group">
          <label htmlFor={`feedback-${submission._id}`}>
            Feedback
          </label>

          <textarea
            id={`feedback-${submission._id}`}
            rows={3}
            value={gradeForm.feedback}
            onChange={(event) =>
              onChange(
                submission._id,
                "feedback",
                event.target.value
              )
            }
            placeholder="Give feedback to the student..."
          />
        </div>

        <button
          className="teacher-grade-button"
          type="submit"
          disabled={isGrading}
        >
          {isGrading ? "Saving grade..." : "Save grade"}
          {!isGrading && <CheckCircle2 size={16} />}
        </button>
      </form>
    </article>
  );
}

function TeacherSelfAttendance({ token }) {
  const [records, setRecords] = useState([]); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const headers = { Authorization: `Bearer ${token}` }; const today = getLocalDate();
  async function load() { setLoading(true); try { const response = await axios.get(`${API_BASE}/operations/staff-attendance/mine`, { headers }); setRecords(response.data?.records || []); } catch (e) { setError(e.response?.data?.message || "Unable to load attendance history."); } finally { setLoading(false); } }
  useEffect(() => { load(); }, []);
  async function markAttendance() { setSaving(true); setError(""); setMessage(""); try { const response = await axios.post(`${API_BASE}/operations/staff-attendance/mine`, { date: today }, { headers }); setMessage(response.data?.message || "Attendance marked."); await load(); } catch (e) { setError(e.response?.data?.message || "Unable to mark attendance."); } finally { setSaving(false); } }
  const markedToday = records.some((record) => String(record.date).slice(0, 10) === today);
  return <TeacherPage title="My Attendance" subtitle="Mark your own employee attendance and view your attendance history."><section className="teacher-panel"><button type="button" disabled={saving || markedToday} onClick={markAttendance}>{saving ? "Submitting…" : markedToday ? "Today's attendance marked" : "Mark today's attendance"}</button><p>If you could not mark attendance or worked at another institute location, submit an attendance regularization request.</p>{message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}<h3>Attendance history</h3>{loading ? <p>Loading…</p> : records.map((record) => <p key={record._id}>{formatDate(record.date)} · {record.status}</p>)}</section></TeacherPage>;
}

function TeacherRegularization({ token }) {
  const [form, setForm] = useState({ date: getLocalDate(), requestedStatus: "present", reason: "", workLocation: "", checkInTime: "", checkOutTime: "" });
  const [requests, setRequests] = useState([]); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(""); const [loadError, setLoadError] = useState(""); const [message, setMessage] = useState("");
  const headers = { Authorization: `Bearer ${token}` };
  async function load() { setLoading(true); setLoadError(""); try { const r = await axios.get(`${API_BASE}/attendance-regularization`, { headers }); setRequests(r.data?.requests || []); } catch (e) { setLoadError(e.response?.data?.message || "Unable to load requests."); } finally { setLoading(false); } }
  useEffect(() => { load(); }, []);
  async function submit(e) { e.preventDefault(); setSaving(true); setError(""); setMessage(""); try { const r = await axios.post(`${API_BASE}/attendance-regularization`, form, { headers }); setMessage(r.data?.message || "Request submitted."); setForm((old) => ({ ...old, reason: "", workLocation: "", checkInTime: "", checkOutTime: "" })); await load(); } catch (e) { setError(e.response?.data?.message || "Unable to submit request."); } finally { setSaving(false); } }
  return (
    <TeacherPage
      title="Attendance Regularization"
      subtitle="Request a correction if you missed attendance or worked at another institute location."
    >
      <section className="teacher-request-section teacher-regularization-apply">
        <div className="teacher-panel-heading">
          <div>
            <h2>Submit a request</h2>
            <p>Provide the attendance details that need to be corrected.</p>
          </div>
        </div>

        {error && (
          <div className="teacher-error-banner" role="alert">
            <AlertCircle size={17} />
            {error}
          </div>
        )}

        {message && (
          <div className="teacher-notice" role="status">
            <CheckCircle2 size={17} />
            {message}
          </div>
        )}

        <form className="teacher-regularization-form" onSubmit={submit}>
          <div className="teacher-regularization-grid">
            <div className="teacher-form-group">
              <label htmlFor="teacher-regularization-date">Date *</label>
              <input
                id="teacher-regularization-date"
                type="date"
                required
                value={form.date}
                onChange={(event) =>
                  setForm((current) => ({ ...current, date: event.target.value }))
                }
              />
            </div>

            <div className="teacher-form-group">
              <label htmlFor="teacher-regularization-status">Correct status *</label>
              <select
                id="teacher-regularization-status"
                required
                value={form.requestedStatus}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    requestedStatus: event.target.value,
                  }))
                }
              >
                <option value="present">Present</option>
                <option value="absent">Absent</option>
                <option value="late">Late</option>
                <option value="leave">Leave</option>
              </select>
            </div>

            <div className="teacher-form-group">
              <label htmlFor="teacher-regularization-location">
                Work location <span>(optional)</span>
              </label>
              <input
                id="teacher-regularization-location"
                maxLength={200}
                value={form.workLocation}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    workLocation: event.target.value,
                  }))
                }
              />
            </div>

            <div className="teacher-form-group">
              <label htmlFor="teacher-regularization-check-in">
                Check-in time
              </label>
              <input
                id="teacher-regularization-check-in"
                type="time"
                value={form.checkInTime}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    checkInTime: event.target.value,
                  }))
                }
              />
            </div>

            <div className="teacher-form-group">
              <label htmlFor="teacher-regularization-check-out">
                Check-out time
              </label>
              <input
                id="teacher-regularization-check-out"
                type="time"
                value={form.checkOutTime}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    checkOutTime: event.target.value,
                  }))
                }
              />
            </div>

            <div className="teacher-form-group teacher-regularization-reason">
              <label htmlFor="teacher-regularization-reason">Reason *</label>
              <textarea
                id="teacher-regularization-reason"
                required
                maxLength={1000}
                rows={4}
                value={form.reason}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    reason: event.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="teacher-request-form-actions">
            <p>Your request will remain pending until it is reviewed.</p>
            <button
              className="teacher-primary-button"
              type="submit"
              disabled={saving}
            >
              {saving ? "Submitting…" : "Submit regularization request"}
            </button>
          </div>
        </form>
      </section>

      <section className="teacher-request-section teacher-regularization-history">
        <div className="teacher-panel-heading">
          <div>
            <h2>My requests</h2>
            <p>Track the review status and details of your submissions.</p>
          </div>
          <button
            className="teacher-refresh-button"
            type="button"
            disabled={loading}
            onClick={load}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="teacher-attendance-loading">
            <div className="teacher-spinner" />
            <span>Loading requests...</span>
          </div>
        ) : loadError ? (
          <div className="teacher-error-banner" role="alert">
            <AlertCircle size={17} />
            {loadError}
            <button type="button" onClick={load}>
              Try again
            </button>
          </div>
        ) : requests.length ? (
          <div className="teacher-regularization-list">
            {requests.map((item) => {
              const status = item.status || "pending";
              const requestedStatus = item.requestedStatus || "Unknown";
              const statusLabel =
                status.charAt(0).toUpperCase() + status.slice(1);

              return (
                <article className="teacher-regularization-card" key={item._id}>
                  <div className="teacher-regularization-card-header">
                    <div>
                      <span className="teacher-regularization-eyebrow">
                        Attendance correction
                      </span>
                      <h3>{formatDate(item.date)}</h3>
                    </div>
                    <span
                      className={`teacher-regularization-status status-${status}`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <dl className="teacher-regularization-details">
                    <div>
                      <dt>Requested status</dt>
                      <dd>
                        {requestedStatus.charAt(0).toUpperCase() +
                          requestedStatus.slice(1)}
                      </dd>
                    </div>
                    {item.workLocation && (
                      <div>
                        <dt>Work location</dt>
                        <dd>{item.workLocation}</dd>
                      </div>
                    )}
                    {(item.checkInTime || item.checkOutTime) && (
                      <div>
                        <dt>Requested time</dt>
                        <dd>
                          {item.checkInTime || "No check-in"} –{" "}
                          {item.checkOutTime || "No check-out"}
                        </dd>
                      </div>
                    )}
                  </dl>

                  <div className="teacher-regularization-reason">
                    <strong>Reason</strong>
                    <p>{item.reason}</p>
                  </div>

                  {item.reviewNote && (
                    <div className="teacher-regularization-review">
                      <strong>Review note</strong>
                      <p>{item.reviewNote}</p>
                    </div>
                  )}
                  <p className="teacher-regularization-created">
                    Submitted {formatDate(item.createdAt)}
                  </p>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No regularization requests yet"
            description="Your submitted attendance corrections will appear here."
          />
        )}
      </section>
    </TeacherPage>
  );
}

function TeacherDashboard({ token, onLogout }) {
  const [dashboard, setDashboard] = useState(null);
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState("success");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Assignment grading
  const [gradeForms, setGradeForms] = useState({});
  const [gradingIds, setGradingIds] = useState([]);

  // Assignment creation
  const [assignmentForm, setAssignmentForm] = useState({
    title: "",
    description: "",
    subjectId: "",
    dueDate: "",
    totalMarks: "100",
  });

  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const [assignmentSuccess, setAssignmentSuccess] = useState("");

  // Attendance
  const [
    selectedAttendanceSectionKey,
    setSelectedAttendanceSectionKey,
  ] = useState("");

  const [attendanceDate, setAttendanceDate] = useState(getLocalDate);
  const [attendanceEntries, setAttendanceEntries] = useState({});
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceSaving, setAttendanceSaving] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");
  const [attendanceMessage, setAttendanceMessage] = useState("");
  const [attendanceReloadKey, setAttendanceReloadKey] = useState(0);

  // Exam creation
  const [examForm, setExamForm] = useState({
    title: "",
    examType: "unit_test",
    subjectId: "",
    examDate: "",
    totalMarks: "100",
    passingMarks: "40",
  });

  const [examSaving, setExamSaving] = useState(false);
  const [examCreateError, setExamCreateError] = useState("");
  const [examCreateSuccess, setExamCreateSuccess] = useState("");

  // Exam list and results
  const [exams, setExams] = useState([]);
  const [examsLoading, setExamsLoading] = useState(false);
  const [examsError, setExamsError] = useState("");
  const [selectedExamId, setSelectedExamId] = useState("");

  const [examResults, setExamResults] = useState([]);
  const [examResultsLoading, setExamResultsLoading] = useState(false);
  const [examResultsError, setExamResultsError] = useState("");
  const [examResultsMessage, setExamResultsMessage] = useState("");
  const [examResultsReloadKey, setExamResultsReloadKey] = useState(0);

  const [examMarks, setExamMarks] = useState({});
  const [examMarksSaving, setExamMarksSaving] = useState(false);

  // Leave management
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leaveLoading, setLeaveLoading] = useState(false);
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);
  const [leaveError, setLeaveError] = useState("");
  const [leaveNotice, setLeaveNotice] = useState("");
  const [leaveReloadKey, setLeaveReloadKey] = useState(0);
  const [leaveForm, setLeaveForm] = useState({
    leaveType: "casual",
    startDate: getLocalDate(),
    endDate: "",
    reason: "",
  });

  // ============================================
  // LOAD DASHBOARD AND EXAMS
  // ============================================

  async function loadDashboard() {
    if (!token) return;

    setLoading(true);
    setError("");

    try {
      const response = await axios.get(
        `${API_BASE}/teacher/dashboard`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const payload = response.data?.data ?? response.data;

      setDashboard(payload);

      setSelectedAttendanceSectionKey(
        (current) =>
          current || payload.classTeacherSections?.[0]?.key || ""
      );

      setAssignmentForm((current) => {
        const subjectStillAssigned = payload.assignedSubjects?.some(
          (subject) =>
            String(subject._id) === String(current.subjectId)
        );

        return {
          ...current,
          subjectId: subjectStillAssigned
            ? current.subjectId
            : payload.assignedSubjects?.[0]?._id || "",
        };
      });

      setExamForm((current) => {
        const subjectStillAssigned = payload.assignedSubjects?.some(
          (subject) =>
            String(subject._id) === String(current.subjectId)
        );

        return {
          ...current,
          subjectId: subjectStillAssigned
            ? current.subjectId
            : payload.assignedSubjects?.[0]?._id || "",
        };
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load the teacher dashboard."
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadExams() {
    if (!token) return;

    setExamsLoading(true);
    setExamsError("");

    try {
      const response = await axios.get(`${API_BASE}/exams`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const examList = response.data?.exams || [];

      setExams(examList);

      setSelectedExamId((current) => {
        if (current && examList.some(
          (exam) => String(exam._id) === String(current)
        )) {
          return current;
        }

        return examList[0]?._id || "";
      });
    } catch (requestError) {
      setExamsError(
        requestError.response?.data?.message ||
          "Unable to load examinations."
      );
    } finally {
      setExamsLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
    loadExams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Load leave history when the teacher opens Leave Management.
  useEffect(() => {
    if (!token || activeTab !== "Leave Management") {
      return undefined;
    }

    let cancelled = false;

    async function fetchLeaveRequests() {
      setLeaveLoading(true);
      setLeaveError("");

      try {
        const response = await axios.get(`${API_BASE}/leaves/my`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (cancelled) return;
        setLeaveRequests(response.data?.leaves || []);
      } catch (requestError) {
        if (cancelled) return;

        setLeaveError(
          requestError.response?.data?.message ||
            "Unable to load your leave history."
        );
      } finally {
        if (!cancelled) {
          setLeaveLoading(false);
        }
      }
    }

    fetchLeaveRequests();

    return () => {
      cancelled = true;
    };
  }, [token, activeTab, leaveReloadKey]);

  const assignedSubjects = dashboard?.assignedSubjects || [];
  const students = dashboard?.students || [];

  const classTeacherSections = dashboard?.classTeacherSections || [];
  const selectedAttendanceSection = classTeacherSections.find((section) => section.key === selectedAttendanceSectionKey);
  const attendanceStudents = selectedAttendanceSection
    ? students.filter((student) => getId(student.classId) === getId(selectedAttendanceSection.classId) && getId(student.sectionId) === getId(selectedAttendanceSection.sectionId))
    : [];

  const selectedExam = exams.find(
    (exam) => String(exam._id) === String(selectedExamId)
  );

  const selectedExamStudents = selectedExam
    ? students.filter(
        (student) =>
          getId(student.classId) === getId(selectedExam.classId) &&
          getId(student.sectionId) === getId(selectedExam.sectionId)
      )
    : [];

  // ============================================
  // LOAD SAVED ATTENDANCE
  // ============================================

  useEffect(() => {
    if (
      !dashboard ||
      !token ||
      !selectedAttendanceSection ||
      !attendanceDate
    ) {
      return undefined;
    }

    let cancelled = false;

    async function fetchAttendance() {
      setAttendanceLoading(true);
      setAttendanceError("");
      setAttendanceMessage("");

      try {
        const response = await axios.get(`${API_BASE}/attendance`, {
          params: {
            classId: getId(selectedAttendanceSection.classId),
            sectionId: getId(selectedAttendanceSection.sectionId),
            date: attendanceDate,
          },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (cancelled) return;

        const existingRecords = response.data?.records || [];

        const existingByStudent = new Map(
          existingRecords.map((record) => [
            getId(record.studentId),
            record,
          ])
        );

        const nextEntries = {};

        attendanceStudents.forEach((student) => {
          const existing = existingByStudent.get(
            String(student._id)
          );

          nextEntries[String(student._id)] = {
            status: existing?.status || "",
            remarks: existing?.remarks || "",
          };
        });

        setAttendanceEntries(nextEntries);

        if (existingRecords.length > 0) {
          setAttendanceMessage(
            `Loaded ${existingRecords.length} saved attendance record(s).`
          );
        }
      } catch (requestError) {
        if (cancelled) return;

        setAttendanceEntries({});

        setAttendanceError(
          requestError.response?.data?.message ||
            "Unable to retrieve attendance for this date."
        );
      } finally {
        if (!cancelled) {
          setAttendanceLoading(false);
        }
      }
    }

    fetchAttendance();

    return () => {
      cancelled = true;
    };
  }, [
    token,
    dashboard,
    selectedAttendanceSection,
    selectedAttendanceSectionKey,
    attendanceDate,
    students.length,
    attendanceReloadKey,
  ]);

  // ============================================
  // LOAD SELECTED EXAM RESULTS
  // ============================================

  useEffect(() => {
    if (
      activeTab !== "Exams & Results" ||
      !selectedExamId ||
      !token
    ) {
      return undefined;
    }

    let cancelled = false;

    async function fetchExamResults() {
      setExamResultsLoading(true);
      setExamResultsError("");

      try {
        const response = await axios.get(
          `${API_BASE}/exams/${selectedExamId}/results`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (cancelled) return;

        const results = response.data?.results || [];

        setExamResults(results);

        // Populate the marks form with previously saved marks.
        const loadedMarks = {};

        results.forEach((result) => {
          const studentId = getId(result.studentId);

          if (!studentId) return;

          loadedMarks[studentId] = {
            marksObtained: String(result.marksObtained ?? ""),
            remarks: result.remarks || "",
          };
        });

        setExamMarks(loadedMarks);
      } catch (requestError) {
        if (cancelled) return;

        setExamResults([]);
        setExamMarks({});

        setExamResultsError(
          requestError.response?.data?.message ||
            "Unable to load results for this examination."
        );
      } finally {
        if (!cancelled) {
          setExamResultsLoading(false);
        }
      }
    }

    fetchExamResults();

    return () => {
      cancelled = true;
    };
  }, [
    token,
    activeTab,
    selectedExamId,
    examResultsReloadKey,
  ]);

  function navigateTo(label) {
    setActiveTab(label);
    setMobileMenuOpen(false);
    setNotice("");
  }

  // ============================================
  // ASSIGNMENT GRADING
  // ============================================

  function updateGradeForm(submissionId, field, value) {
    setGradeForms((previous) => ({
      ...previous,
      [submissionId]: {
        ...(previous[submissionId] || {
          marksAwarded: "",
          feedback: "",
        }),
        [field]: value,
      },
    }));
  }

  async function handleGradeSubmission(event, submission) {
    event.preventDefault();

    const form = gradeForms[submission._id] || {
      marksAwarded: "",
      feedback: "",
    };

    const marks = Number(form.marksAwarded);
    const maximumMarks = Number(
      submission.assignmentId?.totalMarks
    );

    if (
      form.marksAwarded === "" ||
      !Number.isFinite(marks) ||
      marks < 0 ||
      marks > maximumMarks
    ) {
      setNoticeType("error");
      setNotice(`Enter marks between 0 and ${maximumMarks}.`);
      return;
    }

    setGradingIds((previous) => [
      ...previous,
      submission._id,
    ]);

    setNotice("");

    try {
      await axios.patch(
        `${API_BASE}/assignments/submissions/${submission._id}/grade`,
        {
          marksAwarded: marks,
          feedback: form.feedback.trim(),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setNoticeType("success");
      setNotice(
        `Successfully graded ${
          submission.studentId?.user?.name || "the student's"
        } submission.`
      );

      setGradeForms((previous) => {
        const next = { ...previous };
        delete next[submission._id];
        return next;
      });

      await loadDashboard();
    } catch (requestError) {
      setNoticeType("error");
      setNotice(
        requestError.response?.data?.message ||
          "Failed to grade the submission."
      );
    } finally {
      setGradingIds((previous) =>
        previous.filter((id) => id !== submission._id)
      );
    }
  }

  // ============================================
  // CREATE ASSIGNMENT
  // ============================================

  async function handleCreateAssignment(event) {
    event.preventDefault();

    setAssignmentError("");
    setAssignmentSuccess("");

    const title = assignmentForm.title.trim();
    const description = assignmentForm.description.trim();

    const subject = assignedSubjects.find(
      (item) =>
        String(item._id) === String(assignmentForm.subjectId)
    );

    if (!subject) {
      setAssignmentError("Please select an assigned subject.");
      return;
    }

    if (!title || !description || !assignmentForm.dueDate) {
      setAssignmentError("Please complete all required fields.");
      return;
    }

    const totalMarks = Number(assignmentForm.totalMarks);
    const dueDate = new Date(assignmentForm.dueDate);

    if (!Number.isFinite(totalMarks) || totalMarks <= 0) {
      setAssignmentError(
        "Maximum marks must be greater than zero."
      );
      return;
    }

    if (Number.isNaN(dueDate.getTime())) {
      setAssignmentError("Please select a valid due date.");
      return;
    }

    setAssignmentSaving(true);

    try {
      const response = await axios.post(
        `${API_BASE}/assignments`,
        {
          title,
          description,
          classId: getId(subject.classId),
          sectionId: getId(subject.sectionId),
          subjectId: subject._id,
          dueDate: dueDate.toISOString(),
          totalMarks,
          status: "published",
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setAssignmentSuccess(
        response.data?.message ||
          "Assignment published successfully!"
      );

      setNoticeType("success");
      setNotice("Assignment published successfully.");

      setAssignmentForm((current) => ({
        ...current,
        title: "",
        description: "",
        dueDate: "",
        totalMarks: "100",
      }));

      await loadDashboard();
    } catch (requestError) {
      setAssignmentError(
        requestError.response?.data?.message ||
          "Unable to create the assignment."
      );
    } finally {
      setAssignmentSaving(false);
    }
  }

  // ============================================
  // ATTENDANCE HANDLERS
  // ============================================

  function updateAttendance(studentId, field, value) {
    setAttendanceEntries((previous) => ({
      ...previous,
      [studentId]: {
        status: previous[studentId]?.status || "",
        remarks: previous[studentId]?.remarks || "",
        [field]: value,
      },
    }));

    setAttendanceError("");
    setAttendanceMessage("");
  }

  function markAllPresent() {
    setAttendanceEntries((previous) => {
      const next = { ...previous };

      attendanceStudents.forEach((student) => {
        const id = String(student._id);

        next[id] = {
          status: "present",
          remarks: next[id]?.remarks || "",
        };
      });

      return next;
    });

    setAttendanceError("");
    setAttendanceMessage(
      "All students marked present. Review statuses before saving."
    );
  }

  async function saveAttendance(event) {
    event.preventDefault();

    if (!selectedAttendanceSection || !attendanceStudents.length) {
      setAttendanceError("No students were found for this class.");
      return;
    }

    const incomplete = attendanceStudents.filter(
      (student) =>
        !attendanceEntries[String(student._id)]?.status
    );

    if (incomplete.length > 0) {
      setAttendanceError(
        `${incomplete.length} student(s) still need an attendance status.`
      );
      return;
    }

    const records = attendanceStudents.map((student) => {
      const entry = attendanceEntries[String(student._id)];

      return {
        studentId: student._id,
        status: entry.status,
        remarks: entry.remarks?.trim() || "",
      };
    });

    setAttendanceSaving(true);
    setAttendanceError("");
    setAttendanceMessage("");

    try {
      const response = await axios.post(
        `${API_BASE}/attendance`,
        {
          classId: getId(selectedAttendanceSection.classId),
          sectionId: getId(selectedAttendanceSection.sectionId),
          date: attendanceDate,
          records,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setAttendanceMessage(
        response.data?.message ||
          "Attendance saved successfully."
      );

      setNoticeType("success");
      setNotice("Attendance records saved successfully.");
    } catch (requestError) {
      setAttendanceError(
        requestError.response?.data?.message ||
          "Failed to save attendance."
      );
    } finally {
      setAttendanceSaving(false);
    }
  }

  // ============================================
  // CREATE EXAMINATION
  // ============================================

  async function handleCreateExam(event) {
    event.preventDefault();

    setExamCreateError("");
    setExamCreateSuccess("");

    const title = examForm.title.trim();

    const subject = assignedSubjects.find(
      (item) => String(item._id) === String(examForm.subjectId)
    );

    if (!title || !subject || !examForm.examDate) {
      setExamCreateError(
        "Enter an exam title, select a subject, and choose an exam date."
      );
      return;
    }

    const totalMarks = Number(examForm.totalMarks);
    const passingMarks = Number(examForm.passingMarks);
    const examDate = new Date(examForm.examDate);

    if (
      !Number.isFinite(totalMarks) ||
      totalMarks <= 0 ||
      !Number.isFinite(passingMarks) ||
      passingMarks < 0 ||
      passingMarks > totalMarks
    ) {
      setExamCreateError(
        "Passing marks must be between zero and total marks."
      );
      return;
    }

    if (Number.isNaN(examDate.getTime())) {
      setExamCreateError("Choose a valid examination date.");
      return;
    }

    setExamSaving(true);

    try {
      const response = await axios.post(
        `${API_BASE}/exams`,
        {
          title,
          examType: examForm.examType,
          classId: getId(subject.classId),
          sectionId: getId(subject.sectionId),
          subjectId: subject._id,
          examDate: examDate.toISOString(),
          totalMarks,
          passingMarks,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const createdExam = response.data?.exam;

      setExamCreateSuccess(
        response.data?.message ||
          "Examination created successfully."
      );

      setNoticeType("success");
      setNotice("Examination scheduled successfully.");

      if (createdExam?._id) {
        setSelectedExamId(createdExam._id);
      }

      setExamForm((current) => ({
        ...current,
        title: "",
        examDate: "",
        totalMarks: "100",
        passingMarks: "40",
      }));

      await loadExams();
    } catch (requestError) {
      setExamCreateError(
        requestError.response?.data?.message ||
          "Unable to create the examination."
      );
    } finally {
      setExamSaving(false);
    }
  }

  // ============================================
  // EXAM MARK ENTRY
  // ============================================

  function updateExamMark(studentId, field, value) {
    setExamMarks((previous) => ({
      ...previous,
      [studentId]: {
        ...(previous[studentId] || {
          marksObtained: "",
          remarks: "",
        }),
        [field]: value,
      },
    }));

    setExamResultsMessage("");
    setExamResultsError("");
  }

  async function saveExamResults(event) {
    event.preventDefault();

    setExamResultsError("");
    setExamResultsMessage("");

    if (!selectedExam) {
      setExamResultsError("Select an examination first.");
      return;
    }

    if (
      selectedExam.resultsPublished ||
      selectedExam.status === "cancelled"
    ) {
      setExamResultsError(
        "Results cannot be changed after publication or cancellation."
      );
      return;
    }

    if (selectedExamStudents.length === 0) {
      setExamResultsError(
        "No active students were found in this exam's class and section."
      );
      return;
    }

    const incomplete = selectedExamStudents.filter((student) => {
      const entry = examMarks[String(student._id)];
      return !entry || entry.marksObtained === "";
    });

    if (incomplete.length > 0) {
      setExamResultsError(
        `Enter marks for all students. ${incomplete.length} student(s) still need marks.`
      );
      return;
    }

    const records = [];

    for (const student of selectedExamStudents) {
      const entry = examMarks[String(student._id)];
      const marksObtained = Number(entry.marksObtained);
      const remarks = (entry.remarks || "").trim();

      if (
        !Number.isFinite(marksObtained) ||
        marksObtained < 0 ||
        marksObtained > Number(selectedExam.totalMarks)
      ) {
        setExamResultsError(
          `Marks for ${student.user?.name || "a student"} must be between 0 and ${selectedExam.totalMarks}.`
        );
        return;
      }

      if (remarks.length > 2000) {
        setExamResultsError(
          "Remarks cannot exceed 2000 characters."
        );
        return;
      }

      records.push({
        studentId: student._id,
        marksObtained,
        remarks,
      });
    }

    setExamMarksSaving(true);

    try {
      const response = await axios.post(
        `${API_BASE}/exams/${selectedExam._id}/results`,
        { records },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setExamResultsMessage(
        response.data?.message ||
          "Examination results saved successfully."
      );

      setNoticeType("success");
      setNotice("Exam marks saved successfully.");

      setExamResultsReloadKey((current) => current + 1);
      await loadExams();
    } catch (requestError) {
      setExamResultsError(
        requestError.response?.data?.message ||
          "Unable to save examination results."
      );
    } finally {
      setExamMarksSaving(false);
    }
  }

  function selectExam(examId) {
    setSelectedExamId(examId);
    setExamMarks({});
    setExamResults([]);
    setExamResultsMessage("");
    setExamResultsError("");
    setExamResultsReloadKey((current) => current + 1);
  }

  // ============================================
  // LEAVE MANAGEMENT
  // ============================================

  async function handleSubmitLeave(event) {
    event.preventDefault();
    setLeaveError("");
    setLeaveNotice("");

    if (!leaveForm.startDate || !leaveForm.endDate) {
      setLeaveError("Choose both the start date and end date.");
      return;
    }

    if (leaveForm.endDate < leaveForm.startDate) {
      setLeaveError("End date must be on or after the start date.");
      return;
    }

    const reason = leaveForm.reason.trim();

    if (!reason) {
      setLeaveError("Enter a reason for your leave request.");
      return;
    }

    setLeaveSubmitting(true);

    try {
      const response = await axios.post(
        `${API_BASE}/leaves`,
        {
          leaveType: leaveForm.leaveType,
          startDate: leaveForm.startDate,
          endDate: leaveForm.endDate,
          reason,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const emailNotifications = response.data?.emailNotifications;
      let notificationText = "";

      if (emailNotifications) {
        notificationText =
          ` Reviewer emails: ${emailNotifications.sent || 0} sent, ` +
          `${emailNotifications.failed || 0} failed, ` +
          `${emailNotifications.skipped || 0} skipped.`;
      }

      setLeaveNotice(
        (response.data?.message || "Leave request submitted successfully.") +
          notificationText
      );

      setLeaveForm({
        leaveType: "casual",
        startDate: getLocalDate(),
        endDate: "",
        reason: "",
      });

      setLeaveReloadKey((current) => current + 1);
    } catch (requestError) {
      setLeaveError(
        requestError.response?.data?.message ||
          "Unable to submit your leave request."
      );
    } finally {
      setLeaveSubmitting(false);
    }
  }

  function renderLeaveManagement() {
    const leaveTypeLabels = {
      casual: "Casual leave",
      sick: "Sick leave",
      annual: "Annual leave",
      unpaid: "Unpaid leave",
      emergency: "Emergency leave",
      other: "Other",
    };

    return (
      <TeacherPage
        title="Leave Management"
        subtitle="Apply for leave and track the status of your requests."
      >
        <section className="teacher-request-section teacher-leave-apply-panel">
          <div className="teacher-panel-heading">
            <div>
              <h2>Apply for Leave</h2>
              <p>
                Submit your dates and reason. Your request will remain
                pending until it is reviewed.
              </p>
            </div>
          </div>

          {leaveError && (
            <div className="teacher-error-banner" role="alert">
              <AlertCircle size={17} />
              {leaveError}
            </div>
          )}

          {leaveNotice && (
            <div className="teacher-notice" role="status">
              <CheckCircle2 size={17} />
              {leaveNotice}
            </div>
          )}

          <form
            className="teacher-leave-form"
            onSubmit={handleSubmitLeave}
          >
            <div className="teacher-leave-form-grid">
              <div className="teacher-form-group">
                <label htmlFor="teacher-leave-type">Leave type *</label>
                <select
                  id="teacher-leave-type"
                  value={leaveForm.leaveType}
                  onChange={(event) =>
                    setLeaveForm((current) => ({
                      ...current,
                      leaveType: event.target.value,
                    }))
                  }
                  required
                >
                  <option value="casual">Casual leave</option>
                  <option value="sick">Sick leave</option>
                  <option value="annual">Annual leave</option>
                  <option value="unpaid">Unpaid leave</option>
                  <option value="emergency">Emergency leave</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="teacher-form-group">
                <label htmlFor="teacher-leave-start">Start date *</label>
                <input
                  id="teacher-leave-start"
                  type="date"
                  value={leaveForm.startDate}
                  onChange={(event) =>
                    setLeaveForm((current) => ({
                      ...current,
                      startDate: event.target.value,
                    }))
                  }
                  required
                />
              </div>

              <div className="teacher-form-group">
                <label htmlFor="teacher-leave-end">End date *</label>
                <input
                  id="teacher-leave-end"
                  type="date"
                  min={leaveForm.startDate || undefined}
                  value={leaveForm.endDate}
                  onChange={(event) =>
                    setLeaveForm((current) => ({
                      ...current,
                      endDate: event.target.value,
                    }))
                  }
                  required
                />
              </div>

              <div className="teacher-form-group teacher-leave-reason-group">
                <label htmlFor="teacher-leave-reason">Reason *</label>
                <textarea
                  id="teacher-leave-reason"
                  rows={4}
                  maxLength={1000}
                  value={leaveForm.reason}
                  onChange={(event) =>
                    setLeaveForm((current) => ({
                      ...current,
                      reason: event.target.value,
                    }))
                  }
                  placeholder="Explain the reason for your leave request..."
                  required
                />
              </div>
            </div>

            <div className="teacher-leave-form-actions">
              <p>
                Your request will be sent to the school reviewers.
                You will receive an email when a decision is made.
              </p>

              <button
                className="teacher-primary-button"
                type="submit"
                disabled={leaveSubmitting}
              >
                {leaveSubmitting
                  ? "Submitting request..."
                  : "Submit leave request"}
              </button>
            </div>
          </form>
        </section>

        <section className="teacher-request-section teacher-leave-history-panel">
          <div className="teacher-panel-heading">
            <div>
              <h2>My Leave Requests</h2>
              <p>
                Review the status and comments for your previous requests.
              </p>
            </div>

            <button
              className="teacher-refresh-button"
              type="button"
              disabled={leaveLoading}
              onClick={() =>
                setLeaveReloadKey((current) => current + 1)
              }
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {leaveLoading ? (
            <div className="teacher-attendance-loading">
              <div className="teacher-spinner" />
              <span>Loading leave history...</span>
            </div>
          ) : leaveRequests.length > 0 ? (
            <div className="teacher-leave-list">
              {leaveRequests.map((leave) => (
                <article className="teacher-leave-card" key={leave._id}>
                  <div className="teacher-leave-card-top">
                    <div>
                      <span className="teacher-leave-type">
                        {leaveTypeLabels[leave.leaveType] ||
                          leave.leaveType}
                      </span>
                      <h3>
                        {formatDate(leave.startDate)} –{" "}
                        {formatDate(leave.endDate)}
                      </h3>
                    </div>

                    <span
                      className={`teacher-leave-status status-${leave.status}`}
                    >
                      {leave.status?.charAt(0).toUpperCase() +
                        leave.status?.slice(1)}
                    </span>
                  </div>

                  <div className="teacher-leave-reason">
                    <strong>Reason</strong>
                    <p>{leave.reason}</p>
                  </div>

                  {leave.reviewedAt && (
                    <div className="teacher-leave-review">
                      <span>
                        Reviewed by{" "}
                        {leave.reviewedBy?.name ||
                          "School administration"}{" "}
                        on {formatDate(leave.reviewedAt)}
                      </span>

                      {leave.reviewNote && (
                        <p>
                          <strong>Review note:</strong>{" "}
                          {leave.reviewNote}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="teacher-leave-created">
                    Submitted {formatDate(leave.createdAt)}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No leave requests yet"
              description="Your submitted leave requests will appear here."
            />
          )}
        </section>
      </TeacherPage>
    );
  }

  // ============================================
  // LOADING AND ERROR SCREENS
  // ============================================

  if (loading && !dashboard) {
    return (
      <main className="teacher-loading">
        <div className="teacher-spinner" />
        <strong>Loading teacher dashboard...</strong>
      </main>
    );
  }

  if (!dashboard) {
    return (
      <main className="teacher-error-screen">
        <AlertCircle size={36} />
        <h2>Unable to load dashboard</h2>
        <p>{error || "Please check your backend connection."}</p>

        <button
          className="teacher-primary-button"
          type="button"
          onClick={loadDashboard}
        >
          <RefreshCw size={16} />
          Try again
        </button>

        <button
          className="teacher-secondary-button"
          type="button"
          onClick={onLogout}
        >
          Sign out
        </button>
      </main>
    );
  }

  const {
    profile = {},
    summary = {},
    assignments = [],
    pendingSubmissions = [],
    timetable = [],
    upcomingExams = [],
  } = dashboard;

  // ============================================
  // DASHBOARD PAGE
  // ============================================

  function renderDashboard() {
    return (
      <>
        <div className="teacher-page-heading">
          <div>
            <p className="teacher-eyebrow">TEACHER PORTAL</p>
            <h1>Welcome back, {profile.name || "Teacher"}!</h1>
            <p>
              Here's an overview of your classes and teaching activities.
            </p>
          </div>

          <button
            className="teacher-refresh-button"
            type="button"
            onClick={() => {
              loadDashboard();
              loadExams();
            }}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <div className="teacher-stats-grid">
          <StatCard
            icon={BookOpen}
            label="Assigned Subjects"
            value={summary.assignedSubjects}
            color="blue"
          />

          <StatCard
            icon={Users}
            label="Assigned Students"
            value={summary.assignedStudents}
            color="blue"
          />

          <StatCard
            icon={ClipboardList}
            label="Assignments"
            value={summary.assignments}
            color="purple"
          />

          <StatCard
            icon={Clock}
            label="Pending Submissions"
            value={summary.pendingSubmissions}
            color="orange"
          />
        </div>

        <div className="teacher-dashboard-grid">
          <div className="teacher-dashboard-primary">
            <section className="teacher-panel">
              <div className="teacher-panel-heading">
                <div>
                  <h2>Pending Submissions</h2>
                  <p>Review student work and award marks.</p>
                </div>

                <button
                  className="teacher-text-button"
                  type="button"
                  onClick={() => navigateTo("Assignments")}
                >
                  View all <ArrowRight size={15} />
                </button>
              </div>

              {pendingSubmissions.length ? (
                <div className="teacher-submission-list">
                  {pendingSubmissions.slice(0, 3).map((submission) => (
                    <SubmissionCard
                      key={submission._id}
                      token={token}
                      submission={submission}
                      gradeForm={
                        gradeForms[submission._id] || {
                          marksAwarded: "",
                          feedback: "",
                        }
                      }
                      isGrading={gradingIds.includes(submission._id)}
                      onChange={updateGradeForm}
                      onSubmit={handleGradeSubmission}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No pending submissions"
                  description="New student submissions will appear here."
                />
              )}
            </section>
          </div>

          <div className="teacher-dashboard-secondary">
            <section className="teacher-panel">
              <div className="teacher-panel-heading">
                <div>
                  <h2>My Subjects</h2>
                  <p>Your active teaching assignments.</p>
                </div>
              </div>

              {assignedSubjects.length ? (
                <div className="teacher-subject-list">
                  {assignedSubjects.map((subject) => (
                    <article
                      className="teacher-subject-card"
                      key={subject._id}
                    >
                      <div className="teacher-subject-icon">
                        <BookOpen size={20} />
                      </div>

                      <div>
                        <strong>{subject.name}</strong>
                        <span>
                          {subject.className} · Section{" "}
                          {subject.sectionName}
                        </span>
                        <small>
                          {subject.code} · {subject.academicYear}
                        </small>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No subjects assigned"
                  description="Your assigned subjects will appear here."
                />
              )}
            </section>

            <section className="teacher-panel">
              <div className="teacher-panel-heading">
                <div>
                  <h2>Class Timetable</h2>
                  <p>Your scheduled teaching periods.</p>
                </div>

                <button
                  className="teacher-text-button"
                  type="button"
                  onClick={() => navigateTo("Timetable")}
                >
                  View all <ArrowRight size={15} />
                </button>
              </div>

              {timetable.length ? (
                <div className="teacher-timetable-list">
                  {timetable.slice(0, 4).map((item) => (
                    <article
                      className="teacher-timetable-row"
                      key={item._id}
                    >
                      <div className="teacher-timetable-time">
                        <strong>{item.dayOfWeek}</strong>
                        <span>
                          {formatTime(item.startTime)} –{" "}
                          {formatTime(item.endTime)}
                        </span>
                      </div>

                      <div>
                        <strong>{item.subjectId?.name || "Class"}</strong>
                        <span>
                          {item.classId?.name || "Class"} ·{" "}
                          {item.room || "Room not assigned"}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No timetable available"
                  description="Scheduled periods will appear here."
                />
              )}
            </section>

            <section className="teacher-panel">
              <div className="teacher-panel-heading">
                <div>
                  <h2>Upcoming Exams</h2>
                  <p>Scheduled assessments for your subjects.</p>
                </div>

                <button
                  className="teacher-text-button"
                  type="button"
                  onClick={() => navigateTo("Exams & Results")}
                >
                  Manage exams <ArrowRight size={15} />
                </button>
              </div>

              {upcomingExams.length ? (
                <div className="teacher-exam-list">
                  {upcomingExams.map((exam) => (
                    <article
                      className="teacher-exam-row"
                      key={exam._id}
                    >
                      <div className="teacher-exam-icon">
                        <CalendarDays size={20} />
                      </div>

                      <div>
                        <strong>{exam.title}</strong>
                        <span>
                          {exam.subjectId?.name || "Subject"} ·{" "}
                          {formatDate(exam.examDate)}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No upcoming exams"
                  description="Create an examination in Exams & Results."
                />
              )}
            </section>
          </div>
        </div>
      </>
    );
  }

  // ============================================
  // STUDENTS PAGE
  // ============================================

  function renderStudents() {
    return (
      <TeacherPage
        title="My Students"
        subtitle="Students in your assigned class sections."
      >
        {students.length ? (
          <div className="teacher-table-wrapper">
            <table className="teacher-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Admission Number</th>
                  <th>Class</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {students.map((student) => (
                  <tr key={student._id}>
                    <td>
                      <strong>{student.user?.name || "Student"}</strong>
                      <span>{student.user?.email || "—"}</span>
                    </td>

                    <td>{student.admissionNumber || "—"}</td>

                    <td>
                      {student.className} · {student.section}
                    </td>

                    <td>
                      <span className="teacher-active-badge">
                        {student.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No students found"
            description="Students assigned to your classes will appear here."
          />
        )}
      </TeacherPage>
    );
  }

  // ============================================
  // ASSIGNMENTS PAGE
  // ============================================

  function renderAssignments() {
    return (
      <TeacherPage
        title="Assignments"
        subtitle="Create assignments, publish student work, and grade submissions."
      >
        <section className="teacher-panel teacher-create-assignment">
          <div className="teacher-panel-heading">
            <div>
              <h2>Create an Assignment</h2>
              <p>
                Create and publish work for your assigned students.
              </p>
            </div>
          </div>

          {assignmentError && (
            <div className="teacher-error-banner" role="alert">
              <AlertCircle size={17} />
              {assignmentError}
            </div>
          )}

          {assignmentSuccess && (
            <div className="teacher-notice" role="status">
              <CheckCircle2 size={17} />
              {assignmentSuccess}
            </div>
          )}

          <form
            className="teacher-create-assignment-form"
            onSubmit={handleCreateAssignment}
          >
            <div className="teacher-assignment-form-grid">
              <div className="teacher-form-group">
                <label htmlFor="new-assignment-title">
                  Assignment title *
                </label>

                <input
                  id="new-assignment-title"
                  type="text"
                  maxLength={200}
                  required
                  value={assignmentForm.title}
                  onChange={(event) =>
                    setAssignmentForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="e.g. Fractions Practice"
                />
              </div>

              <div className="teacher-form-group">
                <label htmlFor="new-assignment-subject">
                  Subject and class *
                </label>

                <select
                  id="new-assignment-subject"
                  required
                  value={assignmentForm.subjectId}
                  onChange={(event) =>
                    setAssignmentForm((current) => ({
                      ...current,
                      subjectId: event.target.value,
                    }))
                  }
                >
                  <option value="">Select a subject</option>

                  {assignedSubjects.map((subject) => (
                    <option key={subject._id} value={subject._id}>
                      {subject.name} — {subject.className} (
                      {subject.sectionName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="teacher-form-group">
                <label htmlFor="new-assignment-due-date">
                  Due date and time *
                </label>

                <input
                  id="new-assignment-due-date"
                  type="datetime-local"
                  required
                  value={assignmentForm.dueDate}
                  onChange={(event) =>
                    setAssignmentForm((current) => ({
                      ...current,
                      dueDate: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="teacher-form-group">
                <label htmlFor="new-assignment-marks">
                  Maximum marks *
                </label>

                <input
                  id="new-assignment-marks"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={assignmentForm.totalMarks}
                  onChange={(event) =>
                    setAssignmentForm((current) => ({
                      ...current,
                      totalMarks: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="teacher-form-group teacher-assignment-description">
                <label htmlFor="new-assignment-description">
                  Instructions and description *
                </label>

                <textarea
                  id="new-assignment-description"
                  rows={5}
                  maxLength={5000}
                  required
                  value={assignmentForm.description}
                  onChange={(event) =>
                    setAssignmentForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="Explain the task and what students must submit..."
                />
              </div>
            </div>

            <div className="teacher-assignment-form-actions">
              <button
                className="teacher-grade-button"
                type="submit"
                disabled={
                  assignmentSaving || assignedSubjects.length === 0
                }
              >
                {assignmentSaving
                  ? "Publishing..."
                  : "Publish Assignment"}
              </button>
            </div>
          </form>
        </section>

        <h3 className="teacher-section-label">
          Pending submissions ({pendingSubmissions.length})
        </h3>

        {pendingSubmissions.length ? (
          <div className="teacher-submission-list">
            {pendingSubmissions.map((submission) => (
              <SubmissionCard
                key={submission._id}
                token={token}
                submission={submission}
                gradeForm={
                  gradeForms[submission._id] || {
                    marksAwarded: "",
                    feedback: "",
                  }
                }
                isGrading={gradingIds.includes(submission._id)}
                onChange={updateGradeForm}
                onSubmit={handleGradeSubmission}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No pending submissions"
            description="There are no pending submissions at the moment."
          />
        )}

        <h3 className="teacher-section-label">
          Your assignments ({assignments.length})
        </h3>

        {assignments.length ? (
          <div className="teacher-assignment-list">
            {assignments.map((assignment) => (
              <article
                className="teacher-assignment-row"
                key={assignment._id}
              >
                <div className="teacher-assignment-icon">
                  <FileText size={20} />
                </div>

                <div>
                  <strong>{assignment.title}</strong>
                  <span>
                    {assignment.subjectId?.name || "Subject"} ·{" "}
                    {assignment.classId?.name || "Class"}
                  </span>
                  <small>
                    Due {formatDate(assignment.dueDate)} ·{" "}
                    {assignment.totalMarks} marks
                  </small>
                </div>

                <span className="teacher-status-badge">
                  {assignment.status}
                </span>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No assignments found"
            description="Your assignments will appear here."
          />
        )}
      </TeacherPage>
    );
  }

  // ============================================
  // SUBJECTS PAGE
  // ============================================

  function renderSubjects() {
    return (
      <TeacherPage
        title="My Subjects"
        subtitle="Your assigned subjects and teaching sections."
      >
        {assignedSubjects.length ? (
          <div className="teacher-subject-list">
            {assignedSubjects.map((subject) => (
              <article
                className="teacher-subject-card"
                key={subject._id}
              >
                <div className="teacher-subject-icon">
                  <BookOpen size={21} />
                </div>

                <div>
                  <strong>{subject.name}</strong>
                  <span>
                    {subject.className} · Section{" "}
                    {subject.sectionName}
                  </span>
                  <small>
                    {subject.code} · {subject.academicYear}
                  </small>
                </div>

                <span className="teacher-active-badge">
                  {subject.status}
                </span>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No subjects assigned"
            description="Ask your administrator to assign subjects to your account."
          />
        )}
      </TeacherPage>
    );
  }


  // ============================================
  // ATTENDANCE PAGE
  // ============================================

  function renderAttendance() {
    const counts = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
      half_day: 0,
    };

    attendanceStudents.forEach((student) => {
      const status =
        attendanceEntries[String(student._id)]?.status;

      if (status && Object.hasOwn(counts, status)) {
        counts[status] += 1;
      }
    });

    const markedCount = Object.values(counts).reduce(
      (sum, value) => sum + value,
      0
    );

    return (
      <TeacherPage
        title="Attendance"
        subtitle="Mark and review attendance for your assigned classes."
      >
        <div className="teacher-attendance-toolbar">
          <div className="teacher-form-group">
            <label htmlFor="attendance-subject">
              Assigned class and section
            </label>

            <select
              id="attendance-subject"
              value={selectedAttendanceSectionKey}
              onChange={(event) => {
                setSelectedAttendanceSectionKey(event.target.value);
                setAttendanceEntries({});
                setAttendanceMessage("");
                setAttendanceError("");
              }}
            >
              {classTeacherSections.length === 0 && <option value="">No class teacher assignments</option>}
              {classTeacherSections.map((section) => <option key={section.key} value={section.key}>{section.className} ({section.sectionName})</option>)}
            </select>
          </div>

          <div className="teacher-form-group">
            <label htmlFor="attendance-date">Attendance date</label>

            <input
              id="attendance-date"
              type="date"
              value={attendanceDate}
              onChange={(event) => {
                setAttendanceDate(event.target.value);
                setAttendanceMessage("");
                setAttendanceError("");
              }}
            />
          </div>

          <button
            className="teacher-refresh-button"
            type="button"
            disabled={
              attendanceLoading || !selectedAttendanceSection
            }
            onClick={() =>
              setAttendanceReloadKey((current) => current + 1)
            }
          >
            <RefreshCw size={16} />
            Refresh records
          </button>
        </div>

        {selectedAttendanceSection && (
          <div className="teacher-attendance-class-info">
            <div><span>Class</span><strong>{selectedAttendanceSection.className} — {selectedAttendanceSection.sectionName}</strong></div>
            <div><span>Attendance type</span><strong>Daily class attendance</strong></div>
            <div><span>Students</span><strong>{attendanceStudents.length}</strong></div>
          </div>
        )}

        <div className="teacher-attendance-stats">
          {Object.entries(counts).map(([status, count]) => (
            <div key={status}>
              <span>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </span>
              <strong>{count}</strong>
            </div>
          ))}

          <div>
            <span>Marked</span>
            <strong>
              {markedCount}/{attendanceStudents.length}
            </strong>
          </div>
        </div>

        {attendanceLoading && (
          <div className="teacher-attendance-loading">
            <div className="teacher-spinner" />
            <span>Loading saved attendance...</span>
          </div>
        )}

        {attendanceError && (
          <div className="teacher-error-banner" role="alert">
            <AlertCircle size={17} />
            {attendanceError}
          </div>
        )}

        {attendanceMessage && (
          <div className="teacher-notice" role="status">
            <CheckCircle2 size={17} />
            {attendanceMessage}
          </div>
        )}

        {!attendanceLoading && attendanceStudents.length > 0 && (
          <form
            className="teacher-attendance-form"
            onSubmit={saveAttendance}
          >
            <div className="teacher-attendance-actions">
              <p>
                Select a status for every student before saving.
              </p>

              <button
                className="teacher-secondary-button"
                type="button"
                onClick={markAllPresent}
              >
                Mark all present
              </button>
            </div>

            <div className="teacher-attendance-table-wrapper">
              <table className="teacher-table teacher-attendance-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Admission number</th>
                    <th>Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>

                <tbody>
                  {attendanceStudents.map((student) => {
                    const studentId = String(student._id);
                    const entry = attendanceEntries[studentId] || {
                      status: "",
                      remarks: "",
                    };

                    return (
                      <tr key={studentId}>
                        <td>
                          <strong>
                            {student.user?.name || "Student"}
                          </strong>
                          <span>{student.user?.email || ""}</span>
                        </td>

                        <td>{student.admissionNumber || "—"}</td>

                        <td>
                          <select
                            className="teacher-attendance-status"
                            aria-label={`Attendance status for ${
                              student.user?.name || "student"
                            }`}
                            value={entry.status}
                            required
                            onChange={(event) =>
                              updateAttendance(
                                studentId,
                                "status",
                                event.target.value
                              )
                            }
                          >
                            <option value="">Select status</option>

                            {attendanceStatuses.map((status) => (
                              <option
                                key={status.value}
                                value={status.value}
                              >
                                {status.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td>
                          <input
                            className="teacher-attendance-remarks"
                            aria-label={`Remarks for ${
                              student.user?.name || "student"
                            }`}
                            value={entry.remarks}
                            onChange={(event) =>
                              updateAttendance(
                                studentId,
                                "remarks",
                                event.target.value
                              )
                            }
                            placeholder="Optional"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="teacher-attendance-submit-row">
              <span>
                {markedCount === attendanceStudents.length
                  ? "All students have a status."
                  : `${attendanceStudents.length - markedCount} student(s) need a status.`}
              </span>

              <button
                className="teacher-grade-button teacher-attendance-save"
                type="submit"
                disabled={attendanceSaving}
              >
                <Save size={16} />
                {attendanceSaving
                  ? "Saving attendance..."
                  : "Save attendance"}
              </button>
            </div>
          </form>
        )}

        {!attendanceLoading && attendanceStudents.length === 0 && (
          <EmptyState
            title="No students in this section"
            description="Choose an assigned subject with active students."
          />
        )}
      </TeacherPage>
    );
  }

  // ============================================
  // EXAMS AND RESULTS PAGE
  // ============================================

  function renderExams() {
    const resultsLocked =
      selectedExam?.resultsPublished ||
      selectedExam?.status === "cancelled";

    const savedResultIds = new Set(
      examResults.map((result) => getId(result.studentId))
    );

    return (
      <TeacherPage
        title="Exams & Results"
        subtitle="Schedule examinations, record student marks, and review results."
      >
        {/* CREATE EXAM */}

        <section className="teacher-panel teacher-exam-create-panel">
          <div className="teacher-panel-heading">
            <div>
              <h2>Schedule an Examination</h2>
              <p>
                Create an exam for one of your assigned classes and subjects.
              </p>
            </div>
          </div>

          {examCreateError && (
            <div className="teacher-error-banner" role="alert">
              <AlertCircle size={17} />
              {examCreateError}
            </div>
          )}

          {examCreateSuccess && (
            <div className="teacher-notice" role="status">
              <CheckCircle2 size={17} />
              {examCreateSuccess}
            </div>
          )}

          <form
            className="teacher-exam-create-form"
            onSubmit={handleCreateExam}
          >
            <div className="teacher-exam-form-grid">
              <div className="teacher-form-group">
                <label htmlFor="exam-title">Exam title *</label>

                <input
                  id="exam-title"
                  type="text"
                  maxLength={200}
                  required
                  value={examForm.title}
                  onChange={(event) =>
                    setExamForm((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  placeholder="e.g. Mathematics Unit Test 1"
                />
              </div>

              <div className="teacher-form-group">
                <label htmlFor="exam-type">Exam type *</label>

                <select
                  id="exam-type"
                  required
                  value={examForm.examType}
                  onChange={(event) =>
                    setExamForm((current) => ({
                      ...current,
                      examType: event.target.value,
                    }))
                  }
                >
                  {examTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="teacher-form-group">
                <label htmlFor="exam-subject">
                  Subject and class *
                </label>

                <select
                  id="exam-subject"
                  required
                  value={examForm.subjectId}
                  onChange={(event) =>
                    setExamForm((current) => ({
                      ...current,
                      subjectId: event.target.value,
                    }))
                  }
                >
                  <option value="">Select a subject</option>

                  {assignedSubjects.map((subject) => (
                    <option key={subject._id} value={subject._id}>
                      {subject.name} — {subject.className} (
                      {subject.sectionName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="teacher-form-group">
                <label htmlFor="exam-date">Exam date and time *</label>

                <input
                  id="exam-date"
                  type="datetime-local"
                  required
                  value={examForm.examDate}
                  onChange={(event) =>
                    setExamForm((current) => ({
                      ...current,
                      examDate: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="teacher-form-group">
                <label htmlFor="exam-total-marks">
                  Total marks *
                </label>

                <input
                  id="exam-total-marks"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={examForm.totalMarks}
                  onChange={(event) =>
                    setExamForm((current) => ({
                      ...current,
                      totalMarks: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="teacher-form-group">
                <label htmlFor="exam-passing-marks">
                  Passing marks *
                </label>

                <input
                  id="exam-passing-marks"
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={examForm.passingMarks}
                  onChange={(event) =>
                    setExamForm((current) => ({
                      ...current,
                      passingMarks: event.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="teacher-exam-form-actions">
              <button
                className="teacher-grade-button"
                type="submit"
                disabled={
                  examSaving || assignedSubjects.length === 0
                }
              >
                <CalendarDays size={16} />
                {examSaving ? "Scheduling..." : "Schedule Examination"}
              </button>
            </div>
          </form>
        </section>

        {/* EXAM LIST */}

        <section className="teacher-panel teacher-exam-list-panel">
          <div className="teacher-panel-heading">
            <div>
              <h2>Scheduled Examinations</h2>
              <p>Select an exam to enter marks or review saved results.</p>
            </div>

            <button
              className="teacher-refresh-button"
              type="button"
              disabled={examsLoading}
              onClick={() => {
                loadExams();
                setExamResultsReloadKey((current) => current + 1);
              }}
            >
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>

          {examsError && (
            <div className="teacher-error-banner" role="alert">
              <AlertCircle size={17} />
              {examsError}
            </div>
          )}

          {examsLoading && (
            <div className="teacher-attendance-loading">
              <div className="teacher-spinner" />
              <span>Loading examinations...</span>
            </div>
          )}

          {!examsLoading && exams.length > 0 && (
            <div className="teacher-table-wrapper">
              <table className="teacher-table teacher-exam-table">
                <thead>
                  <tr>
                    <th>Examination</th>
                    <th>Subject</th>
                    <th>Exam date</th>
                    <th>Marks</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {exams.map((exam) => (
                    <tr key={exam._id}>
                      <td>
                        <strong>{exam.title}</strong>
                        <span>{formatExamType(exam.examType)}</span>
                      </td>

                      <td>
                        <strong>{exam.subjectId?.name || "Subject"}</strong>
                        <span>{exam.classId?.name || "Class"}</span>
                      </td>

                      <td>{formatDate(exam.examDate)}</td>

                      <td>
                        {exam.totalMarks} total
                        <span>{exam.passingMarks} to pass</span>
                      </td>

                      <td>
                        <span
                          className={
                            exam.resultsPublished
                              ? "teacher-exam-published"
                              : "teacher-exam-unpublished"
                          }
                        >
                          {exam.resultsPublished
                            ? "Published"
                            : exam.status}
                        </span>
                      </td>

                      <td>
                        <button
                          className="teacher-text-button"
                          type="button"
                          onClick={() => selectExam(exam._id)}
                        >
                          {String(exam._id) === String(selectedExamId)
                            ? "Selected"
                            : "Enter marks"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!examsLoading && exams.length === 0 && !examsError && (
            <EmptyState
              title="No examinations scheduled"
              description="Use the form above to schedule your first exam."
            />
          )}
        </section>

        {/* MARKS AND RESULTS */}

        {selectedExam && (
          <section className="teacher-panel teacher-exam-results-panel">
            <div className="teacher-panel-heading">
              <div>
                <p className="teacher-eyebrow">MARK ENTRY</p>
                <h2>{selectedExam.title}</h2>
                <p>
                  {selectedExam.subjectId?.name || "Subject"} ·{" "}
                  {selectedExam.classId?.name || "Class"} ·{" "}
                  {formatExamType(selectedExam.examType)}
                </p>
              </div>

              <div className="teacher-exam-score-summary">
                <span>Total marks</span>
                <strong>{selectedExam.totalMarks}</strong>
                <small>
                  Passing marks: {selectedExam.passingMarks}
                </small>
              </div>
            </div>

            {selectedExam.resultsPublished && (
              <div className="teacher-notice" role="status">
                <ShieldCheck size={18} />
                Results are published. Marks are locked.
              </div>
            )}

            {!selectedExam.resultsPublished &&
              selectedExam.status !== "cancelled" && (
                <div className="teacher-exam-permission-note">
                  <ShieldCheck size={18} />
                  <span>
                    Save student marks here. An admin or principal must
                    publish results before students can view them.
                  </span>
                </div>
              )}

            {selectedExam.status === "cancelled" && (
              <div className="teacher-error-banner" role="alert">
                This examination has been cancelled. Marks cannot be recorded.
              </div>
            )}

            {examResultsError && (
              <div className="teacher-error-banner" role="alert">
                <AlertCircle size={17} />
                {examResultsError}
              </div>
            )}

            {examResultsMessage && (
              <div className="teacher-notice" role="status">
                <CheckCircle2 size={17} />
                {examResultsMessage}
              </div>
            )}

            {examResultsLoading && (
              <div className="teacher-attendance-loading">
                <div className="teacher-spinner" />
                <span>Loading saved marks...</span>
              </div>
            )}

            {!examResultsLoading &&
              selectedExamStudents.length > 0 && (
                <form onSubmit={saveExamResults}>
                  <div className="teacher-exam-mark-summary">
                    <div>
                      <span>Students in class</span>
                      <strong>{selectedExamStudents.length}</strong>
                    </div>

                    <div>
                      <span>Previously saved</span>
                      <strong>
                        {
                          selectedExamStudents.filter((student) =>
                            savedResultIds.has(String(student._id))
                          ).length
                        }
                      </strong>
                    </div>

                    <div>
                      <span>Results visible to students</span>
                      <strong>
                        {selectedExam.resultsPublished ? "Yes" : "No"}
                      </strong>
                    </div>
                  </div>

                  <div className="teacher-table-wrapper">
                    <table className="teacher-table teacher-exam-marks-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Admission number</th>
                          <th>Marks obtained</th>
                          <th>Remarks</th>
                          <th>Outcome</th>
                        </tr>
                      </thead>

                      <tbody>
                        {selectedExamStudents.map((student) => {
                          const id = String(student._id);
                          const entry = examMarks[id] || {
                            marksObtained: "",
                            remarks: "",
                          };

                          const marksEntered =
                            entry.marksObtained !== "";

                          const marks = Number(entry.marksObtained);

                          const hasValidMarks =
                            marksEntered &&
                            Number.isFinite(marks) &&
                            marks >= 0 &&
                            marks <= Number(selectedExam.totalMarks);

                          const hasPassed =
                            hasValidMarks &&
                            marks >= Number(selectedExam.passingMarks);

                          return (
                            <tr key={id}>
                              <td>
                                <strong>
                                  {student.user?.name || "Student"}
                                </strong>
                                <span>
                                  {student.user?.email || ""}
                                </span>
                              </td>

                              <td>
                                {student.admissionNumber || "—"}
                              </td>

                              <td>
                                <input
                                  className="teacher-exam-mark-input"
                                  type="number"
                                  min="0"
                                  max={selectedExam.totalMarks}
                                  step="any"
                                  required
                                  disabled={Boolean(resultsLocked)}
                                  value={entry.marksObtained}
                                  aria-label={`Marks for ${
                                    student.user?.name || "student"
                                  }`}
                                  onChange={(event) =>
                                    updateExamMark(
                                      id,
                                      "marksObtained",
                                      event.target.value
                                    )
                                  }
                                  placeholder={`0–${selectedExam.totalMarks}`}
                                />
                              </td>

                              <td>
                                <input
                                  className="teacher-exam-remarks-input"
                                  type="text"
                                  maxLength={2000}
                                  disabled={Boolean(resultsLocked)}
                                  value={entry.remarks}
                                  aria-label={`Remarks for ${
                                    student.user?.name || "student"
                                  }`}
                                  onChange={(event) =>
                                    updateExamMark(
                                      id,
                                      "remarks",
                                      event.target.value
                                    )
                                  }
                                  placeholder="Optional"
                                />
                              </td>

                              <td>
                                {!hasValidMarks ? (
                                  <span className="teacher-exam-pending">
                                    Pending
                                  </span>
                                ) : (
                                  <span
                                    className={
                                      hasPassed
                                        ? "teacher-exam-pass"
                                        : "teacher-exam-fail"
                                    }
                                  >
                                    {hasPassed ? "Pass" : "Fail"}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {!resultsLocked && (
                    <div className="teacher-exam-save-row">
                      <span>
                        Enter a mark for every student before saving.
                      </span>

                      <button
                        className="teacher-grade-button"
                        type="submit"
                        disabled={examMarksSaving}
                      >
                        <Save size={16} />
                        {examMarksSaving
                          ? "Saving marks..."
                          : "Save Exam Marks"}
                      </button>
                    </div>
                  )}
                </form>
              )}

            {!examResultsLoading &&
              selectedExamStudents.length === 0 && (
                <EmptyState
                  title="No students found"
                  description="No students were found in this examination's class and section."
                />
              )}
          </section>
        )}
      </TeacherPage>
    );
  }

  // ============================================
  // NAVIGATION
  // ============================================

  let pageContent;

  switch (activeTab) {
    case "My Students":
      pageContent = renderStudents();
      break;

    case "Assignments":
      pageContent = renderAssignments();
      break;

    case "My Subjects":
      pageContent = renderSubjects();
      break;

    case "Study Materials":
      pageContent = (
        <TeacherPage
          title="Study Materials"
          subtitle="Upload resources and share them with students and parents in your assigned classes."
        >
          <StudyMaterialsManager
            token={token}
            role="teacher"
            subjects={assignedSubjects}
          />
        </TeacherPage>
      );
      break;

    case "Attendance":
      pageContent = renderAttendance();
      break;

    case "Exams & Results":
      pageContent = renderExams();
      break;

    case "Timetable":
      pageContent = <TeacherPage title="Timetable" subtitle="View all class timetables and filter by class, section, subject and day."><TimetableManager token={token} role="teacher" /></TeacherPage>;
      break;

    case "My Attendance":
      pageContent = <TeacherSelfAttendance token={token} />;
      break;

    case "Attendance Regularization":
      pageContent = <TeacherRegularization token={token} />;
      break;

    case "Program Expenses":
      pageContent = <ProgramExpenses token={token} role="teacher" />;
      break;

    case "Leave Management":
      pageContent = renderLeaveManagement();
      break;

    case "AI Assistant":
      pageContent = <AiAssistantPage token={token} role="teacher" />;
      break;

    case "Profile":
      pageContent = (
        <TeacherPage title="My Profile" subtitle="Review and update your teacher account information.">
          <MyProfile token={token} className="teacher-profile-card" />
        </TeacherPage>
      );
      break;

    default:
      pageContent = renderDashboard();
  }

  // ============================================
  // MAIN LAYOUT
  // ============================================

  return (
    <div className="teacher-app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      {mobileMenuOpen && (
        <button
          type="button"
          className="teacher-sidebar-overlay"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <aside
        className={`teacher-sidebar ${
          mobileMenuOpen ? "teacher-sidebar-open" : ""
        }`}
      >
        <div className="teacher-brand">
          <div className="teacher-brand-logo">
            <BookOpenCheck size={25} />
          </div>

          <div className="teacher-brand-text">
            <strong>School Management</strong>
            <span>Teacher Portal</span>
          </div>

          <button
            className="teacher-mobile-close"
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <p className="teacher-sidebar-caption">WORKSPACE</p>

        <nav className="teacher-navigation">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() => navigateTo(label)}
              className={`teacher-nav-item ${
                activeTab === label ? "teacher-nav-active" : ""
              }`}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="teacher-sidebar-bottom">
          <div className="teacher-sidebar-profile">
            <div className="teacher-avatar">
              {getInitials(profile.name)}
            </div>

            <div>
              <strong>{profile.name || "Teacher"}</strong>
              <span>Teacher account</span>
            </div>

            <button
              type="button"
              onClick={onLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <div className="teacher-workspace">
        <header className="teacher-topbar">
          <div className="teacher-topbar-left">
            <button
              className="teacher-mobile-menu"
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>

            <div className="teacher-breadcrumb">
              <span>Teacher Portal</span>
              <span>/</span>
              <strong>{activeTab}</strong>
            </div>
          </div>

          <div className="teacher-topbar-right">
            <span className="teacher-connected">
              <span />
              Connected
            </span>

            <div className="teacher-topbar-user">
              <div className="teacher-avatar">
                {getInitials(profile.name)}
              </div>

              <div>
                <strong>{profile.name || "Teacher"}</strong>
                <span>{profile.email || ""}</span>
              </div>
            </div>

            <button
              className="teacher-icon-button"
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <main className="teacher-main" id="main-content" tabIndex={-1}>
          {notice && (
            <div
              className={
                noticeType === "error"
                  ? "teacher-error-banner"
                  : "teacher-notice"
              }
              role="status"
            >
              {notice}

              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Dismiss message"
              >
                <X size={15} />
              </button>
            </div>
          )}

          {error && (
            <div className="teacher-error-banner" role="alert">
              <AlertCircle size={18} />
              {error}

              <button type="button" onClick={loadDashboard}>
                Retry
              </button>
            </div>
          )}

          {pageContent}

          <footer className="teacher-footer">
            <span>School Management System</span>

            <span>
              <span className="teacher-footer-dot" />
              Teacher workspace
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}

export default TeacherDashboard;