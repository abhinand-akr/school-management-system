import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  ShieldCheck,
  GraduationCap,
  CalendarDays,
  ClipboardCheck,
  RefreshCw,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Users,
  LockKeyhole,
  Search,
  UserPlus,
  BookOpen,
  UserCog,
  BriefcaseBusiness,
  CalendarCheck,
  CreditCard,
  Check,
  X,
  Award,
  Download,
  FileBadge,
  LayoutDashboard,
  BellRing,
  History,
  Wallet,
  Clock,
} from "lucide-react";
import "./AdminDashboard.css";
import FeeManagement from "./FeeManagement";
import AdminSystemPanel from "./AdminSystemPanel";
import TimetableManager from "../../components/TimetableManager";
import ProgramExpenses from "../../components/ProgramExpenses";
import ClassManagementWorkspace from "../../components/ClassManagementWorkspace";
import MyProfile from "../../components/MyProfile";
import { AppShell } from "../../components/ui/AppShell";
import { BarChartCard } from "../../components/ui/BarChartCard";
import { DonutCard } from "../../components/ui/DonutCard";

const adminNav = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "exams", label: "Exams & Results", icon: GraduationCap },
  { id: "students", label: "Student Management", icon: Users },
  { id: "teachers", label: "Teacher Management", icon: UserCog },
  { id: "staff", label: "Staff Accounts", icon: BriefcaseBusiness },
  { id: "leaves", label: "Leave Regulation", icon: CalendarCheck },
  { id: "regularization", label: "Attendance Regularization", icon: CalendarCheck },
  { id: "payroll", label: "Payroll & Salary", icon: Wallet },
  { id: "fees", label: "Fee Management", icon: CreditCard },
  { id: "expenses", label: "Program Expenses", icon: Wallet },
  { id: "security", label: "Login Activity", icon: History },
  { id: "auditLogs", label: "Audit Logs", icon: ShieldCheck },
  { id: "notices", label: "Notices & Announcements", icon: BellRing },
  { id: "certificates", label: "Certificate Management", icon: Award },
  { id: "timetable", label: "Timetable Management", icon: CalendarCheck },
  { id: "profile", label: "My Profile", icon: UserRoundCog },
];

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const CERTIFICATE_TYPES = [
  ["achievement", "Achievement"],
  ["completion", "Completion"],
  ["bonafide", "Bonafide"],
  ["conduct", "Conduct"],
  ["participation", "Participation"],
  ["transfer", "Transfer"],
  ["other", "Other"],
];

function todayLocal() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getStudentName(result) {
  return (
    result.studentId?.user?.name ||
    result.studentId?.name ||
    "Student"
  );
}

function getStudentRecordName(student) {
  return student.user?.name || student.name || "Student";
}

export default function AdminDashboard({ token, role, onLogout }) {
  // ==================================================
  // EXAMS AND RESULTS
  // ==================================================

  const [exams, setExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [results, setResults] = useState([]);
  const [loadingExams, setLoadingExams] = useState(true);
  const [loadingResults, setLoadingResults] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [activeSection, setActiveSection] = useState(role === "admin" ? "overview" : "exams");

  // ==================================================
  // STUDENT MANAGEMENT
  // ==================================================

  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [studentError, setStudentError] = useState("");
  const [studentNotice, setStudentNotice] = useState("");

  // ==================================================
  // TEACHER AND STAFF MANAGEMENT
  // ==================================================

  const [managedUsers, setManagedUsers] = useState([]);
  const [loadingManagedUsers, setLoadingManagedUsers] = useState(false);
  const [creatingManagedUser, setCreatingManagedUser] = useState(false);
  const creatingManagedUserRef = useRef(false);
  const [managedUserSearch, setManagedUserSearch] = useState("");
  const [managedUserError, setManagedUserError] = useState("");
  const [managedUserNotice, setManagedUserNotice] = useState("");

  const [managedUserForm, setManagedUserForm] = useState({
    name: "", email: "", role: "hr", phone: "", gender: "", dateOfBirth: "", address: "", designation: "", joiningDate: "", employmentType: "full_time", qualification: "", experienceYears: "0", emergencyContact: "", employeeId: "",
  });

  // ==================================================
  // LEAVE MANAGEMENT
  // ==================================================

  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leaveFilter, setLeaveFilter] = useState("pending");
  const [loadingLeaves, setLoadingLeaves] = useState(false);
  const [reviewingLeaveId, setReviewingLeaveId] = useState("");
  const [leaveReviewNotes, setLeaveReviewNotes] = useState({});
  const [leaveError, setLeaveError] = useState("");
  const [leaveNotice, setLeaveNotice] = useState("");
  const [regularizationRequests, setRegularizationRequests] = useState([]);
  const [regularizationBusy, setRegularizationBusy] = useState(false);
  const [regularizationError, setRegularizationError] = useState("");
  const [adminPayroll, setAdminPayroll] = useState([]);
  const [payrollLoading, setPayrollLoading] = useState(false);
  const [payrollError, setPayrollError] = useState("");
  const [loginActivities, setLoginActivities] = useState([]);
  const [loginActivityLoading, setLoginActivityLoading] = useState(false);
  const [loginActivityError, setLoginActivityError] = useState("");
  const [activeSessions, setActiveSessions] = useState([]);
  const [sessionError, setSessionError] = useState("");

  // ==================================================
  // CERTIFICATE MANAGEMENT
  // ==================================================

  const [certificates, setCertificates] = useState([]);
  const [loadingCertificates, setLoadingCertificates] = useState(false);
  const [creatingCertificate, setCreatingCertificate] = useState(false);
  const [downloadingCertificateId, setDownloadingCertificateId] =
    useState("");
  const [revokingCertificateId, setRevokingCertificateId] =
    useState("");
  const [approvingCertificateId, setApprovingCertificateId] = useState("");

  const [certificateSearch, setCertificateSearch] = useState("");
  const [certificateStatusFilter, setCertificateStatusFilter] =
    useState("all");

  const [certificateError, setCertificateError] = useState("");
  const [certificateNotice, setCertificateNotice] = useState("");

  const [certificateForm, setCertificateForm] = useState({
    studentId: "",
    certificateType: "achievement",
    title: "Certificate of Achievement",
    description: "",
    issueDate: todayLocal(),
  });

  const activeClasses = classes.filter(
    (classItem) => classItem.status === "active"
  );

  const selectedExam = exams.find(
    (exam) => String(exam._id) === String(selectedExamId)
  );

  // ==================================================
  // LOAD EXAMS
  // ==================================================

  const loadExams = useCallback(async () => {
    if (!token) return;

    setLoadingExams(true);
    setError("");

    try {
      const response = await axios.get(`${API_BASE}/exams`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const list = response.data?.exams || [];

      setExams(list);

      setSelectedExamId((current) => {
        if (
          current &&
          list.some((exam) => String(exam._id) === String(current))
        ) {
          return current;
        }

        return list[0]?._id || "";
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load examinations."
      );
    } finally {
      setLoadingExams(false);
    }
  }, [token]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  // ==================================================
  // LOAD EXAM RESULTS
  // ==================================================

  useEffect(() => {
    if (!token || !selectedExamId) {
      setResults([]);
      return undefined;
    }

    let cancelled = false;

    async function loadResults() {
      setLoadingResults(true);
      setError("");

      try {
        const response = await axios.get(
          `${API_BASE}/exams/${selectedExamId}/results`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!cancelled) {
          setResults(response.data?.results || []);
        }
      } catch (requestError) {
        if (!cancelled) {
          setResults([]);
          setError(
            requestError.response?.data?.message ||
              "Unable to load examination results."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingResults(false);
        }
      }
    }

    loadResults();

    return () => {
      cancelled = true;
    };
  }, [token, selectedExamId, reloadKey]);

  async function handlePublishResults() {
    if (!selectedExam) return;

    if (selectedExam.resultsPublished) {
      setNotice("Results have already been published.");
      return;
    }

    if (selectedExam.status === "cancelled") {
      setError("Cannot publish results for a cancelled examination.");
      return;
    }

    if (results.length === 0) {
      setError("Save student marks before publishing results.");
      return;
    }

    if (
      !window.confirm(
        `Publish results for "${selectedExam.title}"?`
      )
    ) {
      return;
    }

    setPublishing(true);
    setError("");
    setNotice("");

    try {
      const response = await axios.patch(
        `${API_BASE}/exams/${selectedExam._id}/publish-results`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setNotice(
        response.data?.message || "Results published successfully."
      );

      await loadExams();
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to publish results."
      );
    } finally {
      setPublishing(false);
    }
  }

  const publishedCount = exams.filter(
    (exam) => exam.resultsPublished
  ).length;

  const unpublishedCount = exams.length - publishedCount;

  // ==================================================
  // STUDENT MANAGEMENT
  // ==================================================

  async function editStudentRecord(student) {
    const currentName = student.user?.name || "";
    const currentPhone = student.phone || "";
    const currentAddress = student.address || "";
    const name = window.prompt("Student full name", currentName);
    if (name === null) return;
    const phone = window.prompt("Phone number", currentPhone);
    if (phone === null) return;
    const address = window.prompt("Current address", currentAddress);
    if (address === null) return;
    setStudentError(""); setStudentNotice("");
    try {
      const response = await axios.patch(`${API_BASE}/students/${student._id}`, { name: name.trim(), phone: phone.trim(), address: address.trim() }, { headers: { Authorization: `Bearer ${token}` } });
      setStudentNotice(response.data?.message || "Student details updated.");
      await loadStudents();
    } catch (requestError) { setStudentError(requestError.response?.data?.message || "Unable to update student details."); }
  }

  const loadStudents = useCallback(async () => {
    if (!token) return;

    setLoadingStudents(true);

    try {
      const response = await axios.get(`${API_BASE}/students`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const list = response.data?.students || [];

      setStudents(list);

      setCertificateForm((current) => ({
        ...current,
        studentId:
          current.studentId || list[0]?._id || "",
      }));

      setStudentForm((current) => {
        if (current.classId || list.length === 0) {
          return current;
        }

        return current;
      });
    } catch (requestError) {
      setStudentError(
        requestError.response?.data?.message ||
          "Unable to load students."
      );
    } finally {
      setLoadingStudents(false);
    }
  }, [token]);

  const loadClasses = useCallback(async () => {
    if (!token) return;

    setLoadingClasses(true);

    try {
      const response = await axios.get(`${API_BASE}/classes`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const list = response.data?.classes || [];

      setClasses(list);

      setStudentForm((current) => {
        if (current.classId || list.length === 0) {
          return current;
        }

        const firstClass = list.find(
          (classItem) => classItem.status === "active"
        );

        if (!firstClass) {
          return {
            ...current,
            classId: "",
            sectionId: "",
          };
        }

        return {
          ...current,
          classId: firstClass._id,
          sectionId: firstClass.sections?.[0]?._id || "",
          academicYear:
            firstClass.academicYear || current.academicYear,
        };
      });
    } catch (requestError) {
      setStudentError(
        requestError.response?.data?.message ||
          "Unable to load classes."
      );
    } finally {
      setLoadingClasses(false);
    }
  }, [token]);

  useEffect(() => {
    loadStudents();
    loadClasses();
  }, [loadStudents, loadClasses]);


  const normalizedStudentSearch = studentSearch
    .trim()
    .toLowerCase();

  const filteredStudents = students.filter((student) =>
    [
      student.user?.name,
      student.user?.email,
      student.admissionNumber,
      student.className,
      student.section,
      student.academicYear,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(normalizedStudentSearch)
    )
  );

  // ==================================================
  // TEACHER AND STAFF ACCOUNT MANAGEMENT
  // ==================================================

  const loadManagedUsers = useCallback(async () => {
    if (!token || role !== "admin") return;

    setLoadingManagedUsers(true);
    setManagedUserError("");

    try {
      const response = await axios.get(`${API_BASE}/admin/users`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setManagedUsers(response.data?.users || []);
    } catch (requestError) {
      setManagedUserError(
        requestError.response?.data?.message ||
          "Unable to load user accounts."
      );
    } finally {
      setLoadingManagedUsers(false);
    }
  }, [token, role]);

  useEffect(() => {
    if (activeSection === "teachers" || activeSection === "staff") {
      loadManagedUsers();
    }
  }, [activeSection, loadManagedUsers]);

  const managedUserRoles =
    activeSection === "teachers"
      ? ["teacher"]
      : ["principal", "hr", "clerk"];

  const normalizedManagedUserSearch = managedUserSearch
    .trim()
    .toLowerCase();

  const filteredManagedUsers = managedUsers
    .filter((user) => managedUserRoles.includes(user.role))
    .filter((user) =>
      [user.name, user.email, user.role].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(normalizedManagedUserSearch)
      )
    );

  async function handleCreateManagedUser(event) {
    event.preventDefault();

    if (creatingManagedUserRef.current) return;

    setManagedUserError("");
    setManagedUserNotice("");

    if (role !== "admin") {
      setManagedUserError(
        "Only an administrator can create user accounts."
      );
      return;
    }

    creatingManagedUserRef.current = true;
    const newRole =
      activeSection === "teachers"
        ? "teacher"
        : managedUserForm.role;

    setCreatingManagedUser(true);

    try {
      await axios.post(
        `${API_BASE}/admin/users`,
        {
          name: managedUserForm.name.trim(),
          email: managedUserForm.email.trim(),
          role: newRole,
          staffProfile: { phone: managedUserForm.phone, gender: managedUserForm.gender, dateOfBirth: managedUserForm.dateOfBirth || null, address: managedUserForm.address, designation: managedUserForm.designation, joiningDate: managedUserForm.joiningDate || null, employmentType: managedUserForm.employmentType, qualification: managedUserForm.qualification, experienceYears: Number(managedUserForm.experienceYears || 0), emergencyContact: managedUserForm.emergencyContact, employeeId: managedUserForm.employeeId },
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setManagedUserNotice("Account created. The activation link has been sent to the registered email address.");

      setManagedUserForm({ name: "", email: "", role: "hr", phone: "", gender: "", dateOfBirth: "", address: "", designation: "", joiningDate: "", employmentType: "full_time", qualification: "", experienceYears: "0", emergencyContact: "", employeeId: "" });

      await loadManagedUsers();
    } catch (requestError) {
      setManagedUserError(
        requestError.response?.data?.message ||
          "Unable to create the account."
      );
    } finally {
      creatingManagedUserRef.current = false;
      setCreatingManagedUser(false);
    }
  }

  async function handleEditManagedUser(user) {
    const name = window.prompt("Full name", user.name || ""); if (name === null) return;
    const email = window.prompt("Email address", user.email || ""); if (email === null) return;
    try { await axios.patch(`${API_BASE}/admin/users/${user._id}`, { name: name.trim(), email: email.trim() }, { headers: { Authorization: `Bearer ${token}` } }); setManagedUserNotice("Account details updated."); await loadManagedUsers(); }
    catch (e) { setManagedUserError(e.response?.data?.message || "Unable to update account."); }
  }

  async function handleDeleteManagedUser(user) {
    if (!user?._id || role !== "admin") return;
    if (!window.confirm(`Delete the ${user.role} account for ${user.name}? Historical records will be preserved.`)) return;
    setManagedUserError(""); setManagedUserNotice("");
    try { const response = await axios.delete(`${API_BASE}/admin/users/${user._id}`, { headers: { Authorization: `Bearer ${token}` } }); setManagedUserNotice(response.data?.message || "Account deleted."); await loadManagedUsers(); }
    catch (requestError) { setManagedUserError(requestError.response?.data?.message || "Unable to delete this account."); }
  }

  async function handleToggleManagedUser(user) {
    if (!user?._id || role !== "admin") return;

    const nextActiveState = !user.isActive;

    if (
      !window.confirm(
        `${nextActiveState ? "Activate" : "Deactivate"} ${user.name}'s account?`
      )
    ) {
      return;
    }

    setManagedUserError("");
    setManagedUserNotice("");

    try {
      const response = await axios.patch(
        `${API_BASE}/admin/users/${user._id}/status`,
        {
          isActive: nextActiveState,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setManagedUserNotice(
        response.data?.message || "Account status updated."
      );

      await loadManagedUsers();
    } catch (requestError) {
      setManagedUserError(
        requestError.response?.data?.message ||
          "Unable to change account status."
      );
    }
  }

  // ==================================================
  // LEAVE REGULATION
  // ==================================================

  const loadLeaveRequests = useCallback(async () => {
    if (!token) return;

    setLoadingLeaves(true);
    setLeaveError("");

    try {
      const query =
        leaveFilter === "all"
          ? ""
          : `?status=${encodeURIComponent(leaveFilter)}`;

      const response = await axios.get(
        `${API_BASE}/leaves${query}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setLeaveRequests(response.data?.leaves || []);
    } catch (requestError) {
      setLeaveError(
        requestError.response?.data?.message ||
          "Unable to load leave requests."
      );
    } finally {
      setLoadingLeaves(false);
    }
  }, [token, leaveFilter]);

  useEffect(() => {
    if (activeSection === "leaves") {
      loadLeaveRequests();
    }
  }, [activeSection, loadLeaveRequests]);

  const loadLoginActivity = useCallback(async () => {
    if (!token) return; setLoginActivityLoading(true); setLoginActivityError("");
    try {
      const [activityResponse, sessionResponse] = await Promise.all([
        axios.get(`${API_BASE}/security/login-activity?limit=150`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API_BASE}/auth/sessions`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      setLoginActivities(activityResponse.data?.activities || []);
      setActiveSessions(sessionResponse.data?.sessions || []);
    } catch (error) { setLoginActivityError(error.response?.data?.message || "Unable to load security activity."); }
    finally { setLoginActivityLoading(false); }
  }, [token]);
  useEffect(() => { if (activeSection === "security") loadLoginActivity(); }, [activeSection, loadLoginActivity]);

  async function revokeActiveSession(session) {
    try { await axios.delete(`${API_BASE}/auth/sessions/${session._id}`, { headers: { Authorization: `Bearer ${token}` } }); setActiveSessions((rows) => rows.filter((row) => row._id !== session._id)); }
    catch (error) { setSessionError(error.response?.data?.message || "Unable to revoke session."); }
  }

  const loadAdminPayroll = useCallback(async () => {
    if (!token) return;
    setPayrollLoading(true); setPayrollError("");
    try { const response = await axios.get(`${API_BASE}/operations/payroll`, { headers: { Authorization: `Bearer ${token}` } }); setAdminPayroll(response.data?.records || []); }
    catch (error) { setPayrollError(error.response?.data?.message || "Unable to load payroll records."); }
    finally { setPayrollLoading(false); }
  }, [token]);
  useEffect(() => { if (activeSection === "payroll") loadAdminPayroll(); }, [activeSection, loadAdminPayroll]);
  async function markPayrollPaid(record) {
    try { await axios.patch(`${API_BASE}/operations/payroll/${record._id}/status`, { status: "paid" }, { headers: { Authorization: `Bearer ${token}` } }); await loadAdminPayroll(); }
    catch (error) { setPayrollError(error.response?.data?.message || "Unable to update payroll status."); }
  }

  const loadRegularizationRequests = useCallback(async () => {
    if (!token) return;
    setRegularizationBusy(true); setRegularizationError("");
    try { const response = await axios.get(`${API_BASE}/attendance-regularization`, { headers: { Authorization: `Bearer ${token}` } }); setRegularizationRequests(response.data?.requests || []); }
    catch (error) { setRegularizationError(error.response?.data?.message || "Unable to load regularization requests."); }
    finally { setRegularizationBusy(false); }
  }, [token]);

  useEffect(() => { if (activeSection === "regularization") loadRegularizationRequests(); }, [activeSection, loadRegularizationRequests]);

  async function handleReviewRegularization(request, status) {
    try {
      await axios.patch(`${API_BASE}/attendance-regularization/${request._id}/review`, { status, reviewNote: status === "approved" ? "Approved by administration" : "Rejected by administration" }, { headers: { Authorization: `Bearer ${token}` } });
      await loadRegularizationRequests();
    } catch (error) { setRegularizationError(error.response?.data?.message || "Unable to review request."); }
  }

  async function handleReviewLeave(leave, status) {
    if (!leave?._id) return;

    if (
      !window.confirm(
        `${status === "approved" ? "Approve" : "Reject"} leave request from ${leave.user?.name || "this user"}?`
      )
    ) {
      return;
    }

    setReviewingLeaveId(leave._id);
    setLeaveError("");
    setLeaveNotice("");

    try {
      const response = await axios.patch(
        `${API_BASE}/leaves/${leave._id}/review`,
        {
          status,
          reviewNote: leaveReviewNotes[leave._id] || "",
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setLeaveNotice(
        response.data?.message || `Leave request ${status}.`
      );

      await loadLeaveRequests();
    } catch (requestError) {
      setLeaveError(
        requestError.response?.data?.message ||
          "Unable to review the leave request."
      );
    } finally {
      setReviewingLeaveId("");
    }
  }

  // ==================================================
  // CERTIFICATE MANAGEMENT
  // ==================================================

  const loadCertificates = useCallback(async () => {
    if (!token) return;

    setLoadingCertificates(true);
    setCertificateError("");

    try {
      const query = new URLSearchParams();

      if (certificateStatusFilter !== "all") {
        query.set("status", certificateStatusFilter);
      }

      const queryString = query.toString();

      const response = await axios.get(
        `${API_BASE}/certificates${
          queryString ? `?${queryString}` : ""
        }`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setCertificates(response.data?.certificates || []);
    } catch (requestError) {
      setCertificates([]);

      setCertificateError(
        requestError.response?.data?.message ||
          "Unable to load certificates. Check the certificate API and your account permissions."
      );
    } finally {
      setLoadingCertificates(false);
    }
  }, [token, certificateStatusFilter]);

  useEffect(() => {
    if (activeSection === "certificates") {
      loadCertificates();
    }
  }, [activeSection, loadCertificates, reloadKey]);

  async function handleApproveCertificate(certificate) {
    setApprovingCertificateId(certificate._id); setCertificateError(""); setCertificateNotice("");
    try { const response = await axios.patch(`${API_BASE}/certificates/${certificate._id}/approve`, {}, { headers: { Authorization: `Bearer ${token}` } }); setCertificateNotice(response.data?.message || "Certificate approved and issued."); await loadCertificates(); }
    catch (error) { setCertificateError(error.response?.data?.message || "Unable to approve certificate."); }
    finally { setApprovingCertificateId(""); }
  }

  function updateCertificateForm(event) {
    const { name, value } = event.target;

    setCertificateForm((current) => {
      const next = {
        ...current,
        [name]: value,
      };

      if (name === "certificateType") {
        const selected = CERTIFICATE_TYPES.find(
          ([type]) => type === value
        );

        if (selected) {
          next.title =
            value === "achievement"
              ? "Certificate of Achievement"
              : value === "completion"
                ? "Certificate of Completion"
                : value === "bonafide"
                  ? "Bonafide Certificate"
                  : value === "conduct"
                    ? "Conduct Certificate"
                    : value === "participation"
                      ? "Certificate of Participation"
                      : value === "transfer"
                        ? "Transfer Certificate"
                        : "Student Certificate";
        }
      }

      return next;
    });
  }

  async function handleCreateCertificate(event) {
    event.preventDefault();

    setCertificateError("");
    setCertificateNotice("");

    if (!["admin", "principal"].includes(role)) {
      setCertificateError(
        "Only Admin or Principal can issue certificates."
      );
      return;
    }

    if (!certificateForm.studentId) {
      setCertificateError("Select a student first.");
      return;
    }

    setCreatingCertificate(true);

    try {
      const response = await axios.post(
        `${API_BASE}/certificates`,
        {
          studentId: certificateForm.studentId,
          certificateType: certificateForm.certificateType,
          title: certificateForm.title.trim(),
          description: certificateForm.description.trim(),
          issueDate: certificateForm.issueDate,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const certificate = response.data?.certificate;

      setCertificateNotice(
        `${response.data?.message || "Certificate issued successfully."}${
          certificate?.certificateNumber
            ? ` Certificate No.: ${certificate.certificateNumber}.`
            : ""
        }`
      );

      setCertificateForm((current) => ({
        ...current,
        description: "",
        issueDate: todayLocal(),
      }));

      await loadCertificates();
    } catch (requestError) {
      setCertificateError(
        requestError.response?.data?.message ||
          "Unable to issue the certificate. Check the student and certificate details."
      );
    } finally {
      setCreatingCertificate(false);
    }
  }

  async function handleDownloadCertificate(certificate) {
    if (!certificate?._id) return;

    setDownloadingCertificateId(certificate._id);
    setCertificateError("");

    try {
      const response = await axios.get(
        `${API_BASE}/certificates/${certificate._id}/download`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          responseType: "blob",
        }
      );

      const contentType =
        response.headers["content-type"] || "application/pdf";

      const blob = new Blob([response.data], {
        type: contentType,
      });

      const downloadUrl = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = downloadUrl;
      anchor.download =
        `${certificate.certificateNumber || "certificate"}.pdf`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.URL.revokeObjectURL(downloadUrl);
    } catch (requestError) {
      setCertificateError(
        requestError.response?.data?.message ||
          "Unable to download this certificate."
      );
    } finally {
      setDownloadingCertificateId("");
    }
  }

  async function handleRevokeCertificate(certificate) {
    if (!certificate?._id) return;

    if (!["admin", "principal"].includes(role)) {
      setCertificateError(
        "Only Admin or Principal can revoke certificates."
      );
      return;
    }

    const reason = window.prompt(
      `Enter the reason for revoking ${certificate.certificateNumber}:`
    );

    if (reason === null) return;

    if (reason.trim().length > 500) {
      setCertificateError(
        "The revocation reason cannot exceed 500 characters."
      );
      return;
    }

    if (
      !window.confirm(
        `Revoke certificate ${certificate.certificateNumber}? Its PDF will no longer be downloadable.`
      )
    ) {
      return;
    }

    setRevokingCertificateId(certificate._id);
    setCertificateError("");
    setCertificateNotice("");

    try {
      const response = await axios.patch(
        `${API_BASE}/certificates/${certificate._id}/revoke`,
        {
          reason: reason.trim(),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setCertificateNotice(
        response.data?.message || "Certificate revoked."
      );

      await loadCertificates();
    } catch (requestError) {
      setCertificateError(
        requestError.response?.data?.message ||
          "Unable to revoke the certificate."
      );
    } finally {
      setRevokingCertificateId("");
    }
  }

  const normalizedCertificateSearch = certificateSearch
    .trim()
    .toLowerCase();

  const filteredCertificates = certificates.filter((certificate) =>
    [
      certificate.certificateNumber,
      certificate.studentName,
      certificate.student?.admissionNumber,
      certificate.title,
      certificate.certificateType,
      certificate.academicYear,
    ].some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(normalizedCertificateSearch)
    )
  );

  // ==================================================
  // SHARED UI HELPERS
  // ==================================================

  function showAdminMessage() {
    return (
      <>
        {error && (
          <div
            className="admin-alert admin-alert-error"
            role="alert"
          >
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {notice && (
          <div
            className="admin-alert admin-alert-success"
            role="status"
          >
            <CheckCircle2 size={18} />
            {notice}
          </div>
        )}
      </>
    );
  }

  // ==================================================
  // MAIN DASHBOARD
  // ==================================================

  return (
    <div className="admin-portal">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-mark">
            <ShieldCheck size={24} />
          </div>

          <div>
            <strong>School Management</strong>
            <span>Administration</span>
          </div>
        </div>

        <div className="admin-sidebar-label">WORKSPACE</div>

        <nav className="admin-mobile-nav">
  {/* 1. System Overview */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "overview" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => setActiveSection("overview")}
    >
      <LayoutDashboard size={18} />
      <span>System Overview</span>
    </button>
  )}

  {/* 2. Student Management */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "students" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => {
        setActiveSection("students");
        setStudentError("");
        setStudentNotice("");
      }}
    >
      <Users size={18} />
      <span>Student Management</span>
    </button>
  )}

  {/* 3. Teacher Management */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "teachers" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => {
        setActiveSection("teachers");
        setManagedUserError("");
        setManagedUserNotice("");
      }}
    >
      <UserCog size={18} />
      <span>Teacher Management</span>
    </button>
  )}

  {/* 4. Staff Management */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "staff" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => {
        setActiveSection("staff");
        setManagedUserError("");
        setManagedUserNotice("");
      }}
    >
      <BriefcaseBusiness size={18} />
      <span>Staff Management</span>
    </button>
  )}

  {role === "admin" && <button className={`admin-nav-item admin-nav-button ${activeSection === "profile" ? "admin-nav-active" : ""}`} type="button" onClick={() => setActiveSection("profile")}><UserCog size={18}/><span>My Profile</span></button>}

  {/* 5. Class Management */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "classes" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => setActiveSection("classes")}
    >
      <BookOpen size={18} />
      <span>Class Management</span>
    </button>
  )}

  {/* 6. Time Management */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "timetable" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => setActiveSection("timetable")}
    >
      <CalendarDays size={18} />
      <span>Time Management</span>
    </button>
  )}

  {/* 7. Exam & Result */}
  <button
    className={`admin-nav-item admin-nav-button ${activeSection === "exams" ? "admin-nav-active" : ""}`}
    type="button"
    onClick={() => {
      setActiveSection("exams");
      setError("");
      setNotice("");
    }}
  >
    <GraduationCap size={18} />
    <span>Exam & Results</span>
  </button>

  {/* 8. Leave & Regularization */}
  {["admin", "principal", "hr"].includes(role) && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "leaves" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => {
        setActiveSection("leaves");
        setLeaveError("");
        setLeaveNotice("");
      }}
    >
      <CalendarCheck size={18} />
      <span>Leave & Regularization</span>
    </button>
  )}

  {/* 9. Attendance & Regularization */}
  {["admin", "hr"].includes(role) && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "regularization" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => setActiveSection("regularization")}
    >
      <CalendarDays size={18} />
      <span>Attendance & Regularization</span>
    </button>
  )}

  {/* 10. Payroll & Salary */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "payroll" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => setActiveSection("payroll")}
    >
      <CreditCard size={18} />
      <span>Payroll & Salary</span>
    </button>
  )}

  {/* 11. Fees Management */}
  {["admin", "principal", "hr", "clerk"].includes(role) && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "fees" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => {
        setActiveSection("fees");
        setError("");
        setNotice("");
      }}
    >
      <CreditCard size={18} />
      <span>Fees Management</span>
    </button>
  )}

  {/* 12. School Expenses */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "expenses" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => setActiveSection("expenses")}
    >
      <Wallet size={18} />
      <span>School Expenses</span>
    </button>
  )}

  {/* 13. Login Activity */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "security" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => setActiveSection("security")}
    >
      <ShieldCheck size={18} />
      <span>Login Activity</span>
    </button>
  )}

  {/* 15. Audit Logs */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "auditLogs" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => setActiveSection("auditLogs")}
    >
      <History size={18} />
      <span>Audit Logs</span>
    </button>
  )}

  {/* 16. Notices & Emails */}
  {role === "admin" && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "notices" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => setActiveSection("notices")}
    >
      <BellRing size={18} />
      <span>Notices & Emails</span>
    </button>
  )}

  {/* Certificates - kept as an additional existing section */}
  {["admin", "principal", "clerk"].includes(role) && (
    <button
      className={`admin-nav-item admin-nav-button ${activeSection === "certificates" ? "admin-nav-active" : ""}`}
      type="button"
      onClick={() => {
        setActiveSection("certificates");
        setCertificateError("");
        setCertificateNotice("");
      }}
    >
      <Award size={18} />
      <span>Certificates</span>
    </button>
  )}
</nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-role-chip">
            <ShieldCheck size={15} />

            {role === "principal"
              ? "Principal account"
              : role === "hr"
                ? "HR account"
                : role === "clerk"
                  ? "Clerk account"
                  : "Admin account"}
          </div>

          <button
            className="admin-logout"
            type="button"
            onClick={onLogout}
          >
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="admin-main" id="main-content" tabIndex={-1}>
        <header className="admin-topbar">
          <div>
            <span className="admin-breadcrumb">
              Administration /
            </span>

            <strong>
              {{
                overview: "System Overview",
                students: "Student Management",
                teachers: "Teacher Management",
                staff: "Staff Management",
                classes: "Class Management",
                timetable: "Time Management",
                exams: "Exam & Results",
                leaves: "Leave & Regularization",
                regularization: "Attendance & Regularization",
                payroll: "Payroll & Salary",
                fees: "Fees Management",
                expenses: "School Expenses",
                security: "Login Activity",
                auditLogs: "Audit Logs",
                notices: "Notices & Emails",
                certificates: "Certificate Management",
              }[activeSection] || "Administration"}
            </strong>
          </div>

          <div className="admin-topbar-right">
            <span className="admin-connected">
              <span />
              API connected
            </span>

            <button
              className="admin-icon-button"
              type="button"
              onClick={() => {
                loadExams();

                if (role === "admin") {
                  loadStudents();
                  loadClasses();

                  if (
                    activeSection === "teachers" ||
                    activeSection === "staff"
                  ) {
                    loadManagedUsers();
                  }
                }

                if (activeSection === "leaves") {
                  loadLeaveRequests();
                }

                if (activeSection === "certificates") {
                  loadCertificates();
                }

                setReloadKey((current) => current + 1);
              }}
              title="Refresh"
              aria-label="Refresh dashboard data"
            >
              <RefreshCw size={18} />
            </button>
            <button
              className="admin-mobile-logout mobile-signout"
              type="button"
              onClick={onLogout}
            >
              <LogOut size={16} />
              Sign out
            </button>
          </div>
        </header>

        <div className="admin-content">
          {role === "admin" && activeSection === "overview" && <AdminSystemPanel token={token} view="overview" onNavigate={setActiveSection} />}
          {activeSection === "profile" && role === "admin" && <section className="admin-card"><MyProfile token={token} /></section>}

          {/* ==========================================
              STUDENT MANAGEMENT
          ========================================== */}

          {activeSection === "students" && role === "admin" && (
            <>
              <div className="admin-page-heading">
                <div>
                  <p className="admin-eyebrow">
                    STUDENT ADMINISTRATION
                  </p>

                  <h1>Student Management</h1>

                  <p>
                    View student records and edit existing details. New admissions are managed by the Principal or office staff.
                  </p>
                </div>

                <div className="admin-access-note">
                  <LockKeyhole size={16} />
                  Admin-only student management
                </div>
              </div>

              {studentError && (
                <div
                  className="admin-alert admin-alert-error"
                  role="alert"
                >
                  <AlertCircle size={18} />
                  <span>{studentError}</span>
                </div>
              )}

              {studentNotice && (
                <div
                  className="admin-alert admin-alert-success"
                  role="status"
                >
                  <CheckCircle2 size={18} />
                  <span>{studentNotice}</span>
                </div>
              )}

              <section className="admin-stats-grid">
                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-blue">
                    <Users size={20} />
                  </div>

                  <span>Total students</span>
                  <strong>{students.length}</strong>
                </article>

                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-blue">
                    <CheckCircle2 size={20} />
                  </div>

                  <span>Active students</span>
                  <strong>
                    {
                      students.filter(
                        (student) => student.status === "active"
                      ).length
                    }
                  </strong>
                </article>

                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-amber">
                    <BookOpen size={20} />
                  </div>

                  <span>Available classes</span>
                  <strong>{activeClasses.length}</strong>
                </article>
              </section>

              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Student record administration</h2>
                    <p>Admin access is limited to viewing and editing existing student records. New admissions are created by the Principal or authorized office staff.</p>
                  </div>
                  <span className="admin-card-heading-icon"><LockKeyhole size={21} /></span>
                </div>
              </section>

              <section className="admin-card">
                <div className="admin-card-heading student-list-heading">
                  <div>
                    <h2>Student records</h2>
                    <p>Search by student name, email, or admission number.</p>
                  </div>

                  <div className="student-search-wrap">
                    <Search size={17} />

                    <input
                      aria-label="Search student records"
                      value={studentSearch}
                      onChange={(event) =>
                        setStudentSearch(event.target.value)
                      }
                      placeholder="Search students…"
                    />
                  </div>
                </div>

                {loadingStudents ? (
                  <div className="admin-loading">
                    Loading student records…
                  </div>
                ) : filteredStudents.length ? (
                  <div className="admin-table-wrap">
                    <table className="admin-results-table">
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Admission number</th>
                          <th>Class / Section</th>
                          <th>Academic year</th>
                          <th>Parent account</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredStudents.map((student) => (
                          <tr key={student._id}>
                            <td>
                              <strong>
                                {student.user?.name || "Student"}
                              </strong>

                              <span>
                                {student.user?.email || "—"}
                              </span>
                            </td>

                            <td>{student.admissionNumber || "—"}</td>

                            <td>
                              <strong>
                                {student.className ||
                                  student.classId?.name ||
                                  "—"}
                              </strong>

                              <span>
                                {student.section || "Not assigned"}
                              </span>
                            </td>

                            <td>{student.academicYear || "—"}</td>
                            <td>{student.parent?.email || "Not linked"} {student.parent?._id && <button className="admin-secondary-action" type="button" onClick={async () => { if (!window.confirm("Delete this parent account? Historical records will be preserved.")) return; try { await axios.delete(`${API_BASE}/admin/users/${student.parent._id}`, { headers: { Authorization: `Bearer ${token}` } }); await loadStudents(); } catch (e) { setStudentError(e.response?.data?.message || "Unable to delete parent account."); } }}>Delete parent account</button>}</td>
                            <td>{student.user?.activationPending ? "Awaiting activation" : student.user?.isActive === false ? "Inactive" : student.status || "unknown"}</td>
                            <td><button className="admin-secondary-action" type="button" onClick={() => editStudentRecord(student)}>Edit details</button> <button className="admin-secondary-action" type="button" onClick={async () => { const userId = student.user?._id; if (!userId || !window.confirm("Delete this student account? Historical academic records will be preserved.")) return; try { await axios.delete(`${API_BASE}/admin/users/${userId}`, { headers: { Authorization: `Bearer ${token}` } }); await loadStudents(); } catch (e) { setStudentError(e.response?.data?.message || "Unable to delete student account."); } }}>Delete account</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="admin-empty admin-empty-inline">
                    <Users size={28} />
                    <strong>No students found</strong>
                    <p>Student records will appear here after admission.</p>
                  </div>
                )}
              </section>
            </>
          )}

          {/* ==========================================
              TEACHER AND STAFF MANAGEMENT
          ========================================== */}

          {(activeSection === "teachers" ||
            activeSection === "staff") && role === "admin" && (
            <>
              <div className="admin-page-heading">
                <div>
                  <p className="admin-eyebrow">SCHOOL PERSONNEL</p>

                  <h1>
                    {activeSection === "teachers"
                      ? "Teacher Management"
                      : "Staff Accounts"}
                  </h1>

                  <p>
                    Create accounts, review user records, and manage
                    account access.
                  </p>
                </div>

                <div className="admin-access-note">
                  <LockKeyhole size={16} />
                  Administrator access
                </div>
              </div>

              {managedUserError && (
                <div className="admin-alert admin-alert-error">
                  <AlertCircle size={18} />
                  {managedUserError}
                </div>
              )}

              {managedUserNotice && (
                <div className="admin-alert admin-alert-success">
                  <CheckCircle2 size={18} />
                  {managedUserNotice}
                </div>
              )}

              <section className="admin-stats-grid">
                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-blue">
                    <Users size={20} />
                  </div>

                  <span>
                    {activeSection === "teachers" ? "Teachers" : "Staff"}
                  </span>

                  <strong>
                    {
                      managedUsers.filter((user) =>
                        managedUserRoles.includes(user.role)
                      ).length
                    }
                  </strong>
                </article>

                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-blue">
                    <CheckCircle2 size={20} />
                  </div>

                  <span>Active accounts</span>

                  <strong>
                    {
                      managedUsers.filter(
                        (user) =>
                          managedUserRoles.includes(user.role) &&
                          user.isActive
                      ).length
                    }
                  </strong>
                </article>

                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-amber">
                    <LockKeyhole size={20} />
                  </div>

                  <span>Inactive accounts</span>

                  <strong>
                    {
                      managedUsers.filter(
                        (user) =>
                          managedUserRoles.includes(user.role) &&
                          !user.isActive
                      ).length
                    }
                  </strong>
                </article>
              </section>

              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>
                      {activeSection === "teachers"
                        ? "Add a teacher"
                        : "Add staff account"}
                    </h2>

                    <p>Create a login account for the selected role.</p>
                  </div>

                  <UserPlus size={22} />
                </div>

                <form onSubmit={handleCreateManagedUser}>
                  <div className="student-form-grid">
                    <div className="admin-field">
                      <label htmlFor="managed-user-name">
                        Full name *
                      </label>

                      <input
                        id="managed-user-name"
                        value={managedUserForm.name}
                        onChange={(event) =>
                          setManagedUserForm((current) => ({
                            ...current,
                            name: event.target.value,
                          }))
                        }
                        required
                      />
                    </div>

                    <div className="admin-field">
                      <label htmlFor="managed-user-email">
                        Email address *
                      </label>

                      <input
                        id="managed-user-email"
                        type="email"
                        value={managedUserForm.email}
                        onChange={(event) =>
                          setManagedUserForm((current) => ({
                            ...current,
                            email: event.target.value,
                          }))
                        }
                        required
                      />
                    </div>

                    {activeSection === "staff" && (
                      <div className="admin-field">
                        <label htmlFor="managed-user-role">
                          Staff role *
                        </label>

                        <select
                          id="managed-user-role"
                          value={managedUserForm.role}
                          onChange={(event) =>
                            setManagedUserForm((current) => ({
                              ...current,
                              role: event.target.value,
                            }))
                          }
                        >
                          <option value="principal">Principal</option>
                                                    <option value="hr">HR</option>
                          <option value="clerk">Clerk</option>
                        </select>
                      </div>
                    )}
                    {["staff", "teachers"].includes(activeSection) && <>
                      <div className="admin-field"><label>Phone</label><input value={managedUserForm.phone} onChange={(e) => setManagedUserForm({ ...managedUserForm, phone: e.target.value })} /></div>
                      <div className="admin-field"><label>Gender</label><select value={managedUserForm.gender} onChange={(e) => setManagedUserForm({ ...managedUserForm, gender: e.target.value })}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></div>
                      <div className="admin-field"><label>Date of birth</label><input type="date" value={managedUserForm.dateOfBirth} onChange={(e) => setManagedUserForm({ ...managedUserForm, dateOfBirth: e.target.value })} /></div>
                      <div className="admin-field"><label>Designation</label><input value={managedUserForm.designation} onChange={(e) => setManagedUserForm({ ...managedUserForm, designation: e.target.value })} /></div>
                      <div className="admin-field"><label>Joining date</label><input type="date" value={managedUserForm.joiningDate} onChange={(e) => setManagedUserForm({ ...managedUserForm, joiningDate: e.target.value })} /></div>
                      <div className="admin-field"><label>Employment type</label><select value={managedUserForm.employmentType} onChange={(e) => setManagedUserForm({ ...managedUserForm, employmentType: e.target.value })}><option value="full_time">Full time</option><option value="part_time">Part time</option><option value="contract">Contract</option><option value="temporary">Temporary</option></select></div>
                      <div className="admin-field"><label>Qualification</label><input value={managedUserForm.qualification} onChange={(e) => setManagedUserForm({ ...managedUserForm, qualification: e.target.value })} /></div>
                      <div className="admin-field"><label>Experience (years)</label><input type="number" min="0" value={managedUserForm.experienceYears} onChange={(e) => setManagedUserForm({ ...managedUserForm, experienceYears: e.target.value })} /></div>
                      <div className="admin-field"><label>Employee ID</label><input value={managedUserForm.employeeId} onChange={(e) => setManagedUserForm({ ...managedUserForm, employeeId: e.target.value })} /></div>
                      <div className="admin-field"><label>Emergency contact</label><input value={managedUserForm.emergencyContact} onChange={(e) => setManagedUserForm({ ...managedUserForm, emergencyContact: e.target.value })} /></div>
                      <div className="admin-field student-field-wide"><label>Address</label><input value={managedUserForm.address} onChange={(e) => setManagedUserForm({ ...managedUserForm, address: e.target.value })} /></div>
                    </>}
                  </div>

                  <div className="student-form-actions">
                    <p>Use a unique email address per account.</p>

                    <button
                      className="admin-publish-button"
                      type="submit"
                      disabled={creatingManagedUser}
                    >
                      <UserPlus size={17} />

                      {creatingManagedUser
                        ? "Creating account…"
                        : "Create account"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="admin-card">
                <div className="admin-card-heading student-list-heading">
                  <div>
                    <h2>
                      {activeSection === "teachers"
                        ? "Teacher records"
                        : "Staff records"}
                    </h2>
                  </div>

                  <div className="student-search-wrap">
                    <Search size={17} />

                    <input
                      aria-label="Search accounts"
                      value={managedUserSearch}
                      onChange={(event) =>
                        setManagedUserSearch(event.target.value)
                      }
                      placeholder="Search accounts…"
                    />
                  </div>
                </div>

                {loadingManagedUsers ? (
                  <div className="admin-loading">
                    Loading accounts…
                  </div>
                ) : filteredManagedUsers.length ? (
                  <div className="admin-table-wrap">
                    <table className="admin-results-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Login ID</th>
                          <th>Role</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredManagedUsers.map((user) => (
                          <tr key={user._id}>
                            <td>{user.name}</td>
                            <td>{user.email}</td>
                            <td>{user.loginId || "—"}</td>
                            <td>{user.role}</td>
                            <td>
                              {user.activationPending ? "Awaiting activation" : user.isActive ? "Active" : "Inactive"}
                            </td>
                            <td>
                              <button
                                className="admin-secondary-action"
                                type="button"
                                disabled={Boolean(user.activationPending)}
                                onClick={() => handleToggleManagedUser(user)}
                              >
                                {user.activationPending ? "Awaiting activation" : user.isActive ? "Deactivate" : "Activate"}
                              </button>
                              <button className="admin-secondary-action" type="button" onClick={() => handleEditManagedUser(user)}>Edit</button>
                              <button className="admin-secondary-action" type="button" onClick={() => handleDeleteManagedUser(user)}>Delete</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="admin-empty">
                    <Users size={28} />
                    <strong>No accounts found</strong>
                  </div>
                )}
              </section>
            </>
          )}

          {activeSection === "classes" && role === "admin" && <ClassManagementWorkspace token={token} role="admin" />}
          {activeSection === "timetable" && role === "admin" && (
            <TimetableManager token={token} role={role} />
          )}
          {/* ==========================================
              EXAMS AND RESULTS
          ========================================== */}

          {activeSection === "exams" && (
            <>
              <div className="admin-page-heading">
                <div>
                  <p className="admin-eyebrow">
                    ACADEMIC ADMINISTRATION
                  </p>

                  <h1>Exams &amp; Results</h1>

                  <p>
                    Review marks saved by teachers and publish results
                    to students.
                  </p>
                </div>

                <div className="admin-access-note">
                  <LockKeyhole size={16} />
                  Admin-only publishing
                </div>
              </div>

              {showAdminMessage()}

              <section className="admin-stats-grid">
                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-blue">
                    <CalendarDays size={20} />
                  </div>

                  <span>Total examinations</span>
                  <strong>{exams.length}</strong>
                </article>

                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-blue">
                    <CheckCircle2 size={20} />
                  </div>

                  <span>Published</span>
                  <strong>{publishedCount}</strong>
                </article>

                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-amber">
                    <ClipboardCheck size={20} />
                  </div>

                  <span>Awaiting publication</span>
                  <strong>{unpublishedCount}</strong>
                </article>
              </section>

              <section className="admin-card">
                <div className="admin-card-heading">
                  <div>
                    <h2>Review examination results</h2>
                    <p>
                      Select an exam to inspect saved marks before
                      publishing.
                    </p>
                  </div>

                  <span className="admin-card-heading-icon">
                    <Trophy size={21} />
                  </span>
                </div>

                <div className="admin-selector-row">
                  <div className="admin-field">
                    <label htmlFor="admin-exam-select">
                      Examination
                    </label>

                    <select
                      id="admin-exam-select"
                      value={selectedExamId}
                      onChange={(event) => {
                        setSelectedExamId(event.target.value);
                        setResults([]);
                        setError("");
                        setNotice("");
                      }}
                    >
                      <option value="">Select an examination</option>

                      {exams.map((exam) => (
                        <option key={exam._id} value={exam._id}>
                          {exam.title} —{" "}
                          {exam.subjectId?.name || "Subject"} (
                          {formatDate(exam.examDate)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedExam && (
                    <div className="admin-exam-meta">
                      <span>
                        {selectedExam.classId?.name || "Class"}
                      </span>

                      <span>
                        {selectedExam.totalMarks} total marks
                      </span>

                      <span>
                        {selectedExam.passingMarks} passing marks
                      </span>
                    </div>
                  )}
                </div>

                {loadingExams && (
                  <div className="admin-loading">
                    Loading examinations…
                  </div>
                )}

                {!loadingExams &&
                  exams.length === 0 &&
                  !error && (
                    <div className="admin-empty">
                      <CalendarDays size={28} />
                      <strong>No examinations found</strong>
                      <p>
                        Create an exam from the Teacher Portal first.
                      </p>
                    </div>
                  )}

                {selectedExam && (
                  <>
                    <div className="admin-results-heading">
                      <div>
                        <h3>{selectedExam.title}</h3>
                        <p>
                          Exam date: {formatDate(selectedExam.examDate)}
                        </p>
                      </div>

                      <span
                        className={`admin-status-pill ${
                          selectedExam.resultsPublished
                            ? "is-published"
                            : "is-unpublished"
                        }`}
                      >
                        {selectedExam.resultsPublished
                          ? "Published"
                          : "Not published"}
                      </span>
                    </div>

                    {loadingResults ? (
                      <div className="admin-loading">
                        Loading saved student marks…
                      </div>
                    ) : results.length > 0 ? (
                      <>
                        <div className="admin-table-wrap">
                          <table className="admin-results-table">
                            <thead>
                              <tr>
                                <th>Student</th>
                                <th>Admission number</th>
                                <th>Marks</th>
                                <th>Outcome</th>
                                <th>Remarks</th>
                              </tr>
                            </thead>

                            <tbody>
                              {results.map((result) => {
                                const student =
                                  result.studentId || {};

                                const passed =
                                  Number(result.marksObtained) >=
                                  Number(selectedExam.passingMarks);

                                return (
                                  <tr key={result._id}>
                                    <td>
                                      <strong>
                                        {getStudentName(result)}
                                      </strong>

                                      <span>
                                        {student.user?.email || "—"}
                                      </span>
                                    </td>

                                    <td>
                                      {student.admissionNumber || "—"}
                                    </td>

                                    <td>
                                      <strong>
                                        {result.marksObtained} /{" "}
                                        {selectedExam.totalMarks}
                                      </strong>
                                    </td>

                                    <td>
                                      <span
                                        className={`admin-outcome ${
                                          passed
                                            ? "is-pass"
                                            : "is-fail"
                                        }`}
                                      >
                                        {passed ? "Pass" : "Fail"}
                                      </span>
                                    </td>

                                    <td>{result.remarks || "—"}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <div className="admin-publish-row">
                          <div className="admin-publish-explainer">
                            <Users size={18} />

                            <span>
                              {selectedExam.resultsPublished
                                ? "Students can view these results."
                                : `${results.length} result record(s) saved. Publishing makes results visible to students.`}
                            </span>
                          </div>

                          <button
                            className="admin-publish-button"
                            type="button"
                            onClick={handlePublishResults}
                            disabled={
                              publishing ||
                              selectedExam.resultsPublished ||
                              selectedExam.status === "cancelled" ||
                              results.length === 0
                            }
                          >
                            {selectedExam.resultsPublished ? (
                              <CheckCircle2 size={17} />
                            ) : (
                              <ShieldCheck size={17} />
                            )}

                            {publishing
                              ? "Publishing…"
                              : selectedExam.resultsPublished
                                ? "Results published"
                                : "Publish results"}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="admin-empty admin-empty-inline">
                        <ClipboardCheck size={28} />
                        <strong>No saved marks yet</strong>
                        <p>
                          Ask the teacher to enter and save marks before
                          publishing.
                        </p>
                      </div>
                    )}
                  </>
                )}
              </section>
            </>
          )}

          {/* ==========================================
              LEAVE REGULATION
          ========================================== */}

          {activeSection === "leaves" && (
            <>
              <div className="admin-page-heading">
                <div>
                  <p className="admin-eyebrow">
                    STAFF ADMINISTRATION
                  </p>

                  <h1>Leave Regulation</h1>

                  <p>
                    Review staff leave requests and record decisions.
                  </p>
                </div>

                <div className="admin-access-note">
                  <LockKeyhole size={16} />
                  Authorized reviewers
                </div>
              </div>

              {leaveError && (
                <div className="admin-alert admin-alert-error">
                  <AlertCircle size={18} />
                  {leaveError}
                </div>
              )}

              {leaveNotice && (
                <div className="admin-alert admin-alert-success">
                  <CheckCircle2 size={18} />
                  {leaveNotice}
                </div>
              )}

              <section className="admin-card">
                <div className="admin-card-heading student-list-heading">
                  <div>
                    <h2>Leave requests</h2>

                    <p>
                      Review submitted leave and record decisions.
                    </p>
                  </div>

                  <div className="admin-field leave-filter-field">
                    <label htmlFor="leave-status-filter">
                      Filter by status
                    </label>

                    <select
                      id="leave-status-filter"
                      value={leaveFilter}
                      onChange={(event) =>
                        setLeaveFilter(event.target.value)
                      }
                    >
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                      <option value="all">All requests</option>
                    </select>
                  </div>
                </div>

                {loadingLeaves ? (
                  <div className="admin-loading">
                    Loading leave requests…
                  </div>
                ) : leaveRequests.length ? (
                  <div className="admin-table-wrap">
                    <table className="admin-results-table leave-table">
                      <thead>
                        <tr>
                          <th>Applicant</th>
                          <th>Leave</th>
                          <th>Dates</th>
                          <th>Reason / review note</th>
                          <th>Status</th>
                          <th>Review</th>
                        </tr>
                      </thead>

                      <tbody>
                        {leaveRequests.map((leave) => (
                          <tr key={leave._id}>
                            <td>
                              <strong>
                                {leave.user?.name || "User"}
                              </strong>

                              <span>
                                {leave.user?.email || "—"}
                              </span>

                              <span>{leave.user?.role || "—"}</span>
                            </td>

                            <td>{leave.leaveType}</td>

                            <td>
                              <strong>
                                {formatDate(leave.startDate)}
                              </strong>

                              <span>
                                to {formatDate(leave.endDate)}
                              </span>
                            </td>

                            <td>
                              <div className="leave-reason">
                                {leave.reason}
                              </div>

                              {leave.reviewNote && (
                                <div className="leave-review-note">
                                  Review: {leave.reviewNote}
                                </div>
                              )}

                              {leave.status === "pending" && (
                                <textarea
                                  className="leave-review-input"
                                  rows={2}
                                  aria-label="Review note"
                                  placeholder="Optional review note"
                                  value={
                                    leaveReviewNotes[leave._id] || ""
                                  }
                                  onChange={(event) =>
                                    setLeaveReviewNotes((current) => ({
                                      ...current,
                                      [leave._id]: event.target.value,
                                    }))
                                  }
                                />
                              )}
                            </td>

                            <td>
                              <span
                                className={`admin-status-pill ${
                                  leave.status === "approved"
                                    ? "is-published"
                                    : leave.status === "pending"
                                      ? "is-unpublished"
                                      : "is-rejected"
                                }`}
                              >
                                {leave.status}
                              </span>
                            </td>

                            <td>
                              {leave.status === "pending" ? (
                                <div className="leave-action-buttons">
                                  <button
                                    type="button"
                                    className="leave-approve-button"
                                    disabled={
                                      reviewingLeaveId === leave._id
                                    }
                                    onClick={() =>
                                      handleReviewLeave(
                                        leave,
                                        "approved"
                                      )
                                    }
                                  >
                                    <Check size={15} />
                                    Approve
                                  </button>

                                  <button
                                    type="button"
                                    className="leave-reject-button"
                                    disabled={
                                      reviewingLeaveId === leave._id
                                    }
                                    onClick={() =>
                                      handleReviewLeave(
                                        leave,
                                        "rejected"
                                      )
                                    }
                                  >
                                    <X size={15} />
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="leave-reviewer">
                                  Reviewed{" "}
                                  {formatDate(leave.reviewedAt)}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="admin-empty admin-empty-inline">
                    <CalendarCheck size={28} />

                    <strong>No leave requests found</strong>

                    <p>
                      There are no requests for this status.
                    </p>
                  </div>
                )}
              </section>
            </>
          )}
          {activeSection === "regularization" && (
            <>
              <div className="admin-page-heading"><div><p className="admin-eyebrow">STAFF ATTENDANCE</p><h1>Attendance Regularization</h1><p>Review attendance correction requests submitted by teachers and staff.</p></div></div>
              {regularizationError && <div className="admin-alert admin-alert-error"><AlertCircle size={18} />{regularizationError}</div>}
              <section className="admin-card"><div className="admin-card-heading"><div><h2>Regularization requests</h2><p>Approvals update the official staff attendance record.</p></div><button type="button" onClick={loadRegularizationRequests}>Refresh</button></div>
                {regularizationBusy ? <div className="admin-loading">Loading requests…</div> : regularizationRequests.length ? <div className="admin-table-wrap"><table className="admin-results-table"><thead><tr><th>Employee</th><th>Date</th><th>Requested status</th><th>Reason / Location / Times</th><th>Status</th><th>Action</th></tr></thead><tbody>{regularizationRequests.map((item) => <tr key={item._id}><td>{item.employee?.name || "Employee"}<span>{item.employee?.email || ""}</span></td><td>{formatDate(item.date)}</td><td>{item.requestedStatus}</td><td>{item.reason}<span>{item.workLocation ? `Location: ${item.workLocation}` : ""}</span><span>{item.checkInTime ? `In: ${item.checkInTime}` : ""}{item.checkOutTime ? ` · Out: ${item.checkOutTime}` : ""}</span></td><td>{item.status}</td><td>{item.status === "pending" ? <div className="fee-row-actions"><button type="button" onClick={() => handleReviewRegularization(item, "approved")}>Approve</button><button type="button" onClick={() => handleReviewRegularization(item, "rejected")}>Reject</button></div> : "Reviewed"}</td></tr>)}</tbody></table></div> : <div className="admin-empty-state">No attendance regularization requests.</div>}
              </section>
            </>
          )}
          {activeSection === "payroll" && role === "admin" && (
            <>
              <div className="admin-page-heading"><div><p className="admin-eyebrow">FINANCE & PERSONNEL</p><h1>Payroll & Salary</h1><p>Review salary records, identify pending payments and mark completed payroll.</p></div><button className="admin-secondary-button" type="button" onClick={loadAdminPayroll}><RefreshCw size={15}/> Refresh</button></div>
              {payrollError && <div className="admin-alert admin-alert-error"><AlertCircle size={18}/>{payrollError}</div>}
              <section className="admin-stats-grid"><article className="admin-stat-card"><span>Total payroll records</span><strong>{adminPayroll.length}</strong></article><article className="admin-stat-card"><span>Paid this period</span><strong>{adminPayroll.filter((item) => item.status === "paid").length}</strong></article><article className="admin-stat-card"><span>Pending payroll</span><strong>{adminPayroll.filter((item) => item.status !== "paid").length}</strong></article></section>
              <section className="admin-card"><div className="admin-card-heading"><div><h2>Employee salary records</h2><p>Bank account details are intentionally not displayed in this workspace.</p></div></div>{payrollLoading ? <div className="admin-loading">Loading payroll…</div> : <div className="admin-table-wrap"><table className="admin-results-table"><thead><tr><th>Employee</th><th>Period</th><th>Basic</th><th>Allowances</th><th>Deductions</th><th>Net salary</th><th>Status</th><th>Action</th></tr></thead><tbody>{adminPayroll.map((record) => <tr key={record._id}><td>{record.employee?.name || "Employee"}<span>{record.employee?.email || ""}</span></td><td>{record.period}</td><td>₹{Number(record.basicPay || 0).toLocaleString("en-IN")}</td><td>₹{Number(record.allowances || 0).toLocaleString("en-IN")}</td><td>₹{Number(record.deductions || 0).toLocaleString("en-IN")}</td><td><strong>₹{Number(record.netPay || 0).toLocaleString("en-IN")}</strong></td><td>{record.status}</td><td>{record.status !== "paid" ? <button type="button" onClick={() => markPayrollPaid(record)}>Mark paid</button> : record.paidAt ? formatDate(record.paidAt) : "Paid"}</td></tr>)}</tbody></table>{!adminPayroll.length && !payrollLoading && <div className="admin-empty admin-empty-inline">No payroll records available.</div>}</div>}</section>
            </>
          )}
          {/* ==========================================
              FEES AND PAYMENTS
          ========================================== */}

          {activeSection === "fees" && (
            <FeeManagement
              token={token}
              role={role}
              reloadKey={reloadKey}
            />
          )}

          {activeSection === "expenses" && role === "admin" && <ProgramExpenses token={token} role="admin" />}
          {activeSection === "security" && role === "admin" && <>
            <div className="admin-page-heading"><div><p className="admin-eyebrow">SECURITY MONITORING</p><h1>Login Activity</h1><p>Review recent successful and failed sign-ins.</p></div><button type="button" onClick={loadLoginActivity}><RefreshCw size={15}/> Refresh</button></div>
            {loginActivityError && <div className="admin-alert admin-alert-error">{loginActivityError}</div>}
            {sessionError && <div className="admin-alert admin-alert-error">{sessionError}</div>}
            <section className="admin-card"><div className="admin-card-heading"><div><h2>Your active sessions</h2><p>Revoke sessions you no longer recognize. Your current session is included.</p></div></div><div className="admin-table-wrap"><table className="admin-results-table"><thead><tr><th>Device / Browser</th><th>IP address</th><th>Last active</th><th>Expires</th><th>Action</th></tr></thead><tbody>{activeSessions.map((session) => <tr key={session._id}><td>{session.userAgent || "Unknown device"}</td><td>{session.ipAddress || "—"}</td><td>{new Date(session.lastUsedAt).toLocaleString("en-IN")}</td><td>{new Date(session.expiresAt).toLocaleString("en-IN")}</td><td><button type="button" onClick={() => revokeActiveSession(session)}>Revoke</button></td></tr>)}</tbody></table>{!activeSessions.length && <div className="admin-empty admin-empty-inline">No active sessions.</div>}</div></section>
            <section className="admin-card">{loginActivityLoading ? <div className="admin-loading">Loading activity…</div> : <div className="admin-table-wrap"><table className="admin-results-table"><thead><tr><th>Account</th><th>Role</th><th>Result</th><th>IP address</th><th>Device / Browser</th><th>Date & time</th></tr></thead><tbody>{loginActivities.map((item) => <tr key={item._id}><td>{item.user?.name || item.email || "Unknown account"}<span>{item.email}</span></td><td>{item.role}</td><td>{item.outcome}</td><td>{item.ipAddress || "—"}</td><td>{item.userAgent || "—"}</td><td>{new Date(item.attemptedAt).toLocaleString("en-IN")}</td></tr>)}</tbody></table>{!loginActivities.length && <div className="admin-empty admin-empty-inline">No login activity recorded yet.</div>}</div>}</section>
          </>}


          {role === "admin" && activeSection === "auditLogs" && (
            <AdminSystemPanel
              token={token}
              view="auditLogs"
              onNavigate={setActiveSection}
            />
          )}


          {role === "admin" && activeSection === "notices" && (
            <AdminSystemPanel
              token={token}
              view="notices"
              onNavigate={setActiveSection}
            />
          )}


          {/* ==========================================
              CERTIFICATE MANAGEMENT
          ========================================== */}

          {activeSection === "certificates" && (
            <>
              <div className="admin-page-heading">
                <div>
                  <p className="admin-eyebrow">
                    STUDENT DOCUMENTS
                  </p>

                  <h1>Certificate Management</h1>

                  <p>
                    Issue certificates, download PDF copies, and manage
                    revoked certificates.
                  </p>
                </div>

                <div className="admin-access-note">
                  <Award size={16} />
                  Certificate administration
                </div>
              </div>

              {certificateError && (
                <div
                  className="admin-alert admin-alert-error"
                  role="alert"
                >
                  <AlertCircle size={18} />
                  <span>{certificateError}</span>
                </div>
              )}

              {certificateNotice && (
                <div
                  className="admin-alert admin-alert-success"
                  role="status"
                >
                  <CheckCircle2 size={18} />
                  <span>{certificateNotice}</span>
                </div>
              )}

              <section className="admin-stats-grid">
                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-blue">
                    <Award size={20} />
                  </div>

                  <span>Certificates shown</span>
                  <strong>{filteredCertificates.length}</strong>
                </article>

                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-blue">
                    <CheckCircle2 size={20} />
                  </div>

                  <span>Active in current view</span>
                  <strong>
                    {
                      filteredCertificates.filter(
                        (certificate) =>
                          certificate.status === "active"
                      ).length
                    }
                  </strong>
                </article>

                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-amber"><Clock size={20} /></div>
                  <span>Pending approval</span>
                  <strong>{filteredCertificates.filter((certificate) => certificate.status === "pending").length}</strong>
                </article>

                <article className="admin-stat-card">
                  <div className="admin-stat-icon admin-stat-amber">
                    <FileBadge size={20} />
                  </div>

                  <span>Revoked in current view</span>
                  <strong>
                    {
                      filteredCertificates.filter(
                        (certificate) =>
                          certificate.status === "revoked"
                      ).length
                    }
                  </strong>
                </article>
              </section>

              {["admin", "principal"].includes(role) && (
                <section className="admin-card">
                  <div className="admin-card-heading">
                    <div>
                      <h2>Issue a certificate</h2>
                      <p>
                        Select a student and enter the certificate details.
                        A unique certificate number is generated by the
                        backend.
                      </p>
                    </div>

                    <Award size={22} />
                  </div>

                  <form
                    onSubmit={handleCreateCertificate}
                  >
                    <div className="student-form-grid">
                      <div className="admin-field">
                        <label htmlFor="certificate-student">
                          Student *
                        </label>

                        <select
                          id="certificate-student"
                          name="studentId"
                          value={certificateForm.studentId}
                          onChange={updateCertificateForm}
                          required
                        >
                          <option value="">Select a student</option>

                          {students.map((student) => (
                            <option
                              key={student._id}
                              value={student._id}
                            >
                              {getStudentRecordName(student)}
                              {student.admissionNumber
                                ? ` — ${student.admissionNumber}`
                                : ""}
                            </option>
                          ))}
                        </select>

                        {students.length === 0 && (
                          <small>
                            No students are loaded. Check student API
                            access and confirm student records exist.
                          </small>
                        )}
                      </div>

                      <div className="admin-field">
                        <label htmlFor="certificate-type">
                          Certificate type *
                        </label>

                        <select
                          id="certificate-type"
                          name="certificateType"
                          value={certificateForm.certificateType}
                          onChange={updateCertificateForm}
                          required
                        >
                          {CERTIFICATE_TYPES.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="admin-field">
                        <label htmlFor="certificate-title">
                          Certificate title *
                        </label>

                        <input
                          id="certificate-title"
                          name="title"
                          value={certificateForm.title}
                          onChange={updateCertificateForm}
                          maxLength={200}
                          required
                        />
                      </div>

                      <div className="admin-field">
                        <label htmlFor="certificate-issue-date">
                          Issue date *
                        </label>

                        <input
                          id="certificate-issue-date"
                          type="date"
                          name="issueDate"
                          value={certificateForm.issueDate}
                          onChange={updateCertificateForm}
                          required
                        />
                      </div>

                      <div className="admin-field student-field-wide">
                        <label htmlFor="certificate-description">
                          Certificate description
                        </label>

                        <textarea
                          id="certificate-description"
                          name="description"
                          value={certificateForm.description}
                          onChange={updateCertificateForm}
                          rows={4}
                          maxLength={2000}
                          placeholder="Describe why the certificate is being awarded."
                        />
                      </div>
                    </div>

                    <div className="student-form-actions">
                      <p>
                        Confirm the student and wording before issuing.
                      </p>

                      <button
                        className="admin-publish-button"
                        type="submit"
                        disabled={
                          creatingCertificate ||
                          loadingStudents ||
                          students.length === 0
                        }
                      >
                        <Award size={17} />

                        {creatingCertificate
                          ? "Issuing certificate…"
                          : "Issue certificate"}
                      </button>
                    </div>
                  </form>
                </section>
              )}

              <section className="admin-card">
                <div className="admin-card-heading student-list-heading">
                  <div>
                    <h2>Certificate records</h2>

                    <p>
                      Search by certificate number, student, title, or
                      admission number.
                    </p>
                  </div>

                  <div className="student-search-wrap">
                    <Search size={17} />

                    <input
                      aria-label="Search certificates"
                      value={certificateSearch}
                      onChange={(event) =>
                        setCertificateSearch(event.target.value)
                      }
                      placeholder="Search certificates…"
                    />
                  </div>
                </div>

                <div className="admin-selector-row">
                  <div className="admin-field">
                    <label htmlFor="certificate-status">
                      Certificate status
                    </label>

                    <select
                      id="certificate-status"
                      value={certificateStatusFilter}
                      onChange={(event) =>
                        setCertificateStatusFilter(event.target.value)
                      }
                    >
                      <option value="pending">Pending approval</option>
                      <option value="active">Active</option>
                      <option value="revoked">Revoked</option>
                      <option value="all">All certificates</option>
                    </select>
                  </div>

                  <button
                    className="admin-secondary-action"
                    type="button"
                    onClick={loadCertificates}
                    disabled={loadingCertificates}
                  >
                    <RefreshCw size={15} />
                    Refresh certificates
                  </button>
                </div>

                {loadingCertificates ? (
                  <div className="admin-loading">
                    Loading certificate records…
                  </div>
                ) : filteredCertificates.length > 0 ? (
                  <div className="admin-table-wrap">
                    <table className="admin-results-table">
                      <thead>
                        <tr>
                          <th>Certificate</th>
                          <th>Student</th>
                          <th>Type</th>
                          <th>Issue date</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredCertificates.map((certificate) => (
                          <tr key={certificate._id}>
                            <td>
                              <strong>
                                {certificate.certificateNumber}
                              </strong>

                              <span>{certificate.title}</span>
                            </td>

                            <td>
                              <strong>
                                {certificate.studentName ||
                                  certificate.student?.user?.name ||
                                  "Student"}
                              </strong>

                              <span>
                                {certificate.student?.admissionNumber ||
                                  certificate.admissionNumber ||
                                  "—"}
                              </span>
                            </td>

                            <td>
                              {String(
                                certificate.certificateType || "other"
                              )
                                .replaceAll("_", " ")
                                .replace(/\b\w/g, (letter) =>
                                  letter.toUpperCase()
                                )}
                            </td>

                            <td>{formatDate(certificate.issueDate)}</td>

                            <td>
                              <span
                                className={`admin-status-pill ${
                                  certificate.status === "active"
                                    ? "is-published"
                                    : "is-unpublished"
                                }`}
                              >
                                {certificate.status}
                              </span>
                            </td>

                            <td>
                              <div className="certificate-action-buttons">
                                { ["admin", "principal"].includes(role) && certificate.status === "pending" && <button type="button" className="admin-secondary-action" disabled={approvingCertificateId === certificate._id} onClick={() => handleApproveCertificate(certificate)}><CheckCircle2 size={14}/>{approvingCertificateId === certificate._id ? "Approving…" : "Approve & issue"}</button> }
                                {certificate.status === "active" && (
                                  <button
                                    type="button"
                                    className="admin-secondary-action"
                                    disabled={
                                      downloadingCertificateId ===
                                      certificate._id
                                    }
                                    onClick={() =>
                                      handleDownloadCertificate(
                                        certificate
                                      )
                                    }
                                  >
                                    <Download size={14} />

                                    {downloadingCertificateId ===
                                    certificate._id
                                      ? "Downloading…"
                                      : "Download PDF"}
                                  </button>
                                )}

                                {["admin", "principal"].includes(role) &&
                                  certificate.status === "active" && (
                                    <button
                                      type="button"
                                      className="admin-secondary-action"
                                      disabled={
                                        revokingCertificateId ===
                                        certificate._id
                                      }
                                      onClick={() =>
                                        handleRevokeCertificate(
                                          certificate
                                        )
                                      }
                                    >
                                      <X size={14} />

                                      {revokingCertificateId ===
                                      certificate._id
                                        ? "Revoking…"
                                        : "Revoke"}
                                    </button>
                                  )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="admin-empty admin-empty-inline">
                    <Award size={28} />

                    <strong>
                      {certificates.length
                        ? "No matching certificates"
                        : "No certificates found"}
                    </strong>

                    <p>
                      {certificates.length
                        ? "Try a different search or status filter."
                        : "Issue a certificate above to start building the certificate register."}
                    </p>
                  </div>
                )}
              </section>
            </>
          )}

          <footer className="admin-footer">
            <span>School Management System</span>

            <span>
              <ShieldCheck size={14} />
              Administration workspace
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}
