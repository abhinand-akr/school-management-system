import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  ShieldCheck, LayoutDashboard, Users, GraduationCap, CalendarCheck,
  Wallet, Bell, RefreshCw, LogOut, CheckCircle2, Clock,
  TrendingUp, AlertCircle, FileBadge, ArrowUpRight, Search,
  UserRoundCog, BookOpenCheck, UserRound, X, Save, CalendarDays, BookOpen, CalendarRange, Award, Download,
} from "lucide-react";
import "./PrincipalDashboard.css";
import TimetableManager from "../components/TimetableManager";
import ProgramExpenses from "../components/ProgramExpenses";
import StudentRegistrationForm from "../components/StudentRegistrationForm";
import ClassManagementWorkspace from "../components/ClassManagementWorkspace";
import MyProfile from "../components/MyProfile";
import StudyMaterialsManager from "../components/StudyMaterialsManager";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const nav = [
  { id: "overview", label: "School Overview", icon: LayoutDashboard },
  { id: "students", label: "Student Management", icon: Users },
  { id: "teachers", label: "Teacher Management", icon: UserRoundCog },
  { id: "academics", label: "Academic Oversight", icon: GraduationCap },
  { id: "classes", label: "Class Management", icon: BookOpen },
  { id: "subjects", label: "Teacher Subject Assignment", icon: BookOpen },
  { id: "materials", label: "Study Materials", icon: BookOpen },
  { id: "years", label: "Academic Years", icon: CalendarRange },
  { id: "certificates", label: "Certificates", icon: Award },
  { id: "timetable", label: "Timetable Management", icon: CalendarCheck },
  { id: "expenses", label: "Program Expenses", icon: Wallet },
  { id: "leaves", label: "Leave Requests", icon: CalendarDays },
  { id: "regularization", label: "Attendance Regularization", icon: CalendarCheck },
  { id: "profile", label: "My Profile", icon: UserRound },
  { id: "myAttendance", label: "My Attendance", icon: CalendarCheck },
  { id: "fees", label: "Fee Overview", icon: Wallet },
  { id: "notices", label: "School Notices", icon: Bell },
];
function money(v) { return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(v || 0)); }
function dateLabel(v) { if (!v) return "—"; const d = new Date(v); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
function percentage(v) { return v === null || v === undefined ? "—" : `${Number(v).toFixed(1)}%`; }
function studentName(student) { return student.user?.name || student.name || "Student"; }

function PrincipalSelfAttendance({ token }) {
  const [records,setRecords]=useState([]); const [error,setError]=useState(""); const [notice,setNotice]=useState(""); const [saving,setSaving]=useState(false);
  const headers={Authorization:`Bearer ${token}`}; const today=new Date().toLocaleDateString("en-CA");
  async function load(){try{const r=await axios.get(`${API_BASE}/operations/staff-attendance/mine`,{headers});setRecords(r.data?.records||[]);}catch(e){setError(e.response?.data?.message||"Unable to load attendance.");}}
  useEffect(()=>{load();},[]);
  const marked=records.some(r=>String(r.date).slice(0,10)===today);
  async function mark(){setSaving(true);setError("");setNotice("");try{const r=await axios.post(`${API_BASE}/operations/staff-attendance/mine`,{date:today},{headers});setNotice(r.data?.message||"Attendance marked.");await load();}catch(e){setError(e.response?.data?.message||"Unable to mark attendance.");}finally{setSaving(false);}}
  return <section className="principal-card"><CardHeading icon={CalendarCheck} title="My Attendance"/><button type="button" disabled={saving||marked} onClick={mark}>{saving?"Submitting…":marked?"Today's attendance marked":"Mark today's attendance"}</button>{notice&&<p>{notice}</p>}{error&&<p role="alert">{error}</p>}<h3>Attendance history</h3>{records.map(r=><p key={r._id}>{dateLabel(r.date)} · {r.status}</p>)}</section>;
}

export default function PrincipalDashboard({ token, onLogout }) {
  const [activeSection, setActiveSection] = useState("overview");
  const [data, setData] = useState({ students: [], classes: [], exams: [], fees: [], leaves: [], regularizations: [], notices: [], teachers: [], subjects: [], academicYears: [], certificates: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewingId, setReviewingId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [teacherSearch, setTeacherSearch] = useState("");
  const [progressLoading, setProgressLoading] = useState(false);
  const [progressCard, setProgressCard] = useState(null);
  const [editingStudent, setEditingStudent] = useState(null);
  const [classAssignment, setClassAssignment] = useState({ classId: "", sectionId: "" });
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [teacherForm, setTeacherForm] = useState({ name: "", email: "", phone: "", gender: "", dateOfBirth: "", address: "", designation: "Teacher", joiningDate: "", employmentType: "full_time", qualification: "", experienceYears: "0", emergencyContact: "", employeeId: "" });
  const [teacherSaving, setTeacherSaving] = useState(false);
  const teacherCreationInFlightRef = useRef(false);
  const [subjectForm, setSubjectForm] = useState({ name: "", code: "", classId: "", sectionId: "", teacherId: "", description: "" });
  const [yearForm, setYearForm] = useState({ name: "2026-2027", startDate: "2026-06-01", endDate: "2027-03-31" });

  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    const endpoints = [
      ["students", `${API_BASE}/students`, "students"],
      ["classes", `${API_BASE}/classes`, "classes"],
      ["exams", `${API_BASE}/exams`, "exams"],
      ["fees", `${API_BASE}/fees`, "fees"],
      ["leaves", `${API_BASE}/leaves`, "leaves"],
      ["regularizations", `${API_BASE}/attendance-regularization`, "requests"],
      ["notices", `${API_BASE}/operations/notices`, "notices"],
      ["teachers", `${API_BASE}/operations/people?role=teacher`, "people"],
      ["subjects", `${API_BASE}/subjects`, "subjects"],
      ["academicYears", `${API_BASE}/academic-years`, "academicYears"],
      ["certificates", `${API_BASE}/certificates`, "certificates"],
    ];
    try {
      const values = await Promise.all(endpoints.map(async ([key, url, dataKey]) => {
        try {
          const response = await axios.get(url, { headers });
          return [key, response.data?.[dataKey] || response.data?.data || []];
        } catch (requestError) {
          if (key === "leaves" || key === "notices" || key === "regularizations") return [key, []];
          throw requestError;
        }
      }));
      setData((old) => ({ ...old, ...Object.fromEntries(values) }));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load principal workspace data. Check API availability and permissions.");
    } finally {
      setLoading(false);
    }
  }, [headers, token]);

  useEffect(() => { loadData(); }, [loadData]);

  async function createSubjectAssignment(event) {
    event.preventDefault(); setError(""); setNotice("");
    try {
      const response = await axios.post(`${API_BASE}/subjects`, subjectForm, { headers });
      setNotice(response.data?.message || "Teacher subject assignment saved.");
      setSubjectForm({ name: "", code: "", classId: "", sectionId: "", teacherId: "", description: "" });
      await loadData();
    } catch (requestError) { setError(requestError.response?.data?.message || "Unable to assign this subject."); }
  }

  async function approveCertificate(certificate) {
    try { await axios.patch(`${API_BASE}/certificates/${certificate._id}/approve`, {}, { headers }); setNotice("Certificate approved and issued."); await loadData(); }
    catch (requestError) { setError(requestError.response?.data?.message || "Unable to approve certificate."); }
  }
  async function downloadCertificate(certificate) {
    try { const response = await axios.get(`${API_BASE}/certificates/${certificate._id}/download`, { headers, responseType: "blob" }); const url = URL.createObjectURL(response.data); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${certificate.certificateNumber}.pdf`; anchor.click(); URL.revokeObjectURL(url); }
    catch (requestError) { setError(requestError.response?.data?.message || "Unable to download certificate."); }
  }

  async function createAcademicYear(event) {
    event.preventDefault(); setError(""); setNotice("");
    try { const response = await axios.post(`${API_BASE}/academic-years`, yearForm, { headers }); setNotice(response.data?.message || "Academic year created."); await loadData(); }
    catch (requestError) { setError(requestError.response?.data?.message || "Unable to create academic year."); }
  }

  async function makeCurrentYear(year) {
    try { await axios.patch(`${API_BASE}/academic-years/${year._id}/current`, {}, { headers }); setNotice(`${year.name} is now the current academic year.`); await loadData(); }
    catch (requestError) { setError(requestError.response?.data?.message || "Unable to change current academic year."); }
  }

  async function reviewLeave(leave, status) {
    const note = window.prompt(`${status === "approved" ? "Approve" : "Reject"} ${leave.user?.name || "this leave request"}. Optional review note:`, leave.reviewNote || "");
    if (note === null) return;
    setReviewingId(leave._id); setError(""); setNotice("");
    try {
      const response = await axios.patch(`${API_BASE}/leaves/${leave._id}/review`, { status, reviewNote: note }, { headers });
      setNotice(response.data?.message || `Leave request ${status}.`);
      await loadData();
    } catch (requestError) { setError(requestError.response?.data?.message || "Unable to review leave request."); }
    finally { setReviewingId(""); }
  }

  async function publishNotice(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(""); setNotice("");
    try {
      const response = await axios.post(`${API_BASE}/operations/notices`, { title: form.get("title"), body: form.get("body"), audience: [form.get("audience")], priority: form.get("priority"), status: "published" }, { headers });
      setNotice(`${response.data?.message || "Notice published."} Email delivery: ${response.data?.emailNotifications?.sent ?? 0} sent, ${response.data?.emailNotifications?.failed ?? 0} failed.`);
      event.currentTarget.reset();
      await loadData();
    } catch (requestError) { setError(requestError.response?.data?.message || "Unable to publish notice."); }
  }

  async function createTeacher(event) {
    event.preventDefault();
    if (teacherCreationInFlightRef.current) return;
    teacherCreationInFlightRef.current = true;
    setTeacherSaving(true); setError(""); setNotice("");
    try {
      const response = await axios.post(`${API_BASE}/operations/teachers`, teacherForm, { headers });
      setNotice(response.data?.message || "Teacher account created.");
      setTeacherForm({ name: "", email: "", phone: "", gender: "", dateOfBirth: "", address: "", designation: "Teacher", joiningDate: "", employmentType: "full_time", qualification: "", experienceYears: "0", emergencyContact: "", employeeId: "" });
      await loadData();
    } catch (requestError) { setError(requestError.response?.data?.message || "Unable to create teacher account."); }
    finally { teacherCreationInFlightRef.current = false; setTeacherSaving(false); }
  }

  async function toggleTeacherStatus(teacher) {
    const nextStatus = !teacher.isActive;
    const action = nextStatus ? "activate" : "deactivate";
    if (!window.confirm(`Are you sure you want to ${action} ${teacher.name}'s teacher account?`)) return;
    setTeacherSaving(true); setError(""); setNotice("");
    try {
      const response = await axios.patch(`${API_BASE}/operations/teachers/${teacher._id}/status`, { isActive: nextStatus }, { headers });
      setNotice(response.data?.message || `Teacher account ${action}d.`);
      await loadData();
    } catch (requestError) { setError(requestError.response?.data?.message || "Unable to update this teacher account."); }
    finally { setTeacherSaving(false); }
  }

  async function openProgressCard(student) {
    setProgressLoading(true); setProgressCard(null); setError("");
    try {
      const response = await axios.get(`${API_BASE}/students/${student._id}/progress-card`, { headers });
      setProgressCard(response.data?.progressCard || null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load this student's progress card.");
    } finally { setProgressLoading(false); }
  }

  function openClassAssignment(student) {
    const assignedClass = data.classes.find((item) => String(item._id) === String(student.classId?._id || student.classId));
    const section = assignedClass?.sections?.find((item) => String(item._id) === String(student.sectionId));
    setEditingStudent(student);
    setClassAssignment({ classId: assignedClass?._id || "", sectionId: section?._id || "" });
  }

  async function saveClassAssignment(event) {
    event.preventDefault();
    if (!editingStudent || !classAssignment.classId || !classAssignment.sectionId) return;
    setSavingAssignment(true); setError(""); setNotice("");
    try {
      const response = await axios.patch(`${API_BASE}/students/${editingStudent._id}/promote`, { ...classAssignment, academicYear: selectedAssignmentClass?.academicYear }, { headers });
      setNotice(response.data?.message || "Student class assignment updated.");
      setEditingStudent(null);
      await loadData();
    } catch (requestError) { setError(requestError.response?.data?.message || "Unable to assign this student to the selected class."); }
    finally { setSavingAssignment(false); }
  }

  const totalFees = data.fees.reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
  const totalPaid = data.fees.reduce((sum, fee) => sum + Number(fee.paidAmount || 0), 0);
  const pendingLeaves = data.leaves.filter((leave) => leave.status === "pending");
  const filteredStudents = data.students.filter((student) => `${studentName(student)} ${student.admissionNumber || ""} ${student.className || ""} ${student.section || ""} ${student.user?.email || ""}`.toLowerCase().includes(studentSearch.toLowerCase()));
  const filteredTeachers = data.teachers.filter((teacher) => `${teacher.name || ""} ${teacher.email || ""}`.toLowerCase().includes(teacherSearch.toLowerCase()));
  const subjectCountFor = (teacherId) => data.subjects.filter((subject) => String(subject.teacherId?._id || subject.teacherId) === String(teacherId)).length;
  const selectedAssignmentClass = data.classes.find((item) => String(item._id) === classAssignment.classId);

  return (
    <div className="principal-portal">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside className="principal-sidebar">
        <div className="principal-brand"><span><ShieldCheck size={23} /></span><div><strong>School Management</strong><small>Principal Console</small></div></div>
        <div className="principal-side-label">LEADERSHIP</div>
        <nav>{nav.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setActiveSection(id)} className={activeSection === id ? "active" : ""}><Icon size={18} />{label}</button>)}</nav>
        <div className="principal-sidebar-bottom"><span className="principal-role-chip"><ShieldCheck size={15} /> Principal account</span><button type="button" onClick={onLogout}><LogOut size={17} /> Sign out</button></div>
      </aside>
      <main className="principal-workspace" id="main-content" tabIndex={-1}>
        <header className="principal-topbar"><div><span>School leadership / </span><strong>{nav.find((item) => item.id === activeSection)?.label}</strong></div><div className="principal-topbar-actions"><button type="button" disabled={loading} onClick={loadData}><RefreshCw size={16} /> Refresh</button><button type="button" className="mobile-signout" onClick={onLogout}><LogOut size={16} /> Sign out</button></div></header>
        <section className="principal-main">
          <div className="principal-heading"><div><p>ACADEMIC LEADERSHIP</p><h1>{nav.find((item) => item.id === activeSection)?.label || "School Overview"}</h1><span>Monitor academic operations, approvals, and school-wide information.</span></div></div>
          {error && <div className="principal-alert error"><AlertCircle size={17} />{error}</div>}{notice && <div className="principal-alert success"><CheckCircle2 size={17} />{notice}</div>}
          {loading && data.students.length === 0 ? <div className="principal-loading"><RefreshCw size={18} /> Loading school data…</div> : null}

          {activeSection === "overview" && <>
            <div className="principal-stats-grid"><Stat icon={Users} label="Student records" value={data.students.length} /><Stat icon={GraduationCap} label="Active classes" value={data.classes.filter((item) => item.status === "active").length} /><Stat icon={UserRound} label="Teachers" value={data.teachers.length} /><Stat icon={CalendarCheck} label="Pending leave requests" value={pendingLeaves.length} /></div>
            <div className="principal-overview-grid"><section className="principal-card"><CardHeading icon={Clock} title="Pending approvals" action={() => setActiveSection("leaves")} />{pendingLeaves.length ? pendingLeaves.slice(0, 5).map((leave) => <div className="principal-row" key={leave._id}><div><strong>{leave.user?.name || "Staff member"}</strong><span>{leave.leaveType} · {dateLabel(leave.startDate)} – {dateLabel(leave.endDate)}</span></div><button type="button" onClick={() => setActiveSection("leaves")}>View request <ArrowUpRight size={14} /></button></div>) : <EmptyState title="No pending leave requests" detail="New leave requests will appear here." />}</section><section className="principal-card"><CardHeading icon={TrendingUp} title="Academic activity" action={() => setActiveSection("academics")} /><div className="principal-activity-row"><span>Scheduled exams</span><strong>{data.exams.length}</strong></div><div className="principal-activity-row"><span>Published notices</span><strong>{data.notices.filter((item) => item.status === "published").length}</strong></div><div className="principal-activity-row"><span>Fee collection rate</span><strong>{totalFees > 0 ? `${Math.round(totalPaid / totalFees * 100)}%` : "—"}</strong></div><div className="principal-activity-row"><span>Timetable entries can be managed</span><strong><button type="button" onClick={() => setActiveSection("timetable")}>Open <ArrowUpRight size={13} /></button></strong></div><p className="principal-muted">Student records, teacher allocations, timetables, and expense approvals are available from the leadership menu.</p></section></div>
          </>}

          {activeSection === "students" && <>
            <StudentRegistrationForm token={token} onRegistered={loadData} />
            <section className="principal-card">
            <CardHeading icon={Users} title="Student management" />
            <div className="principal-search"><Search size={16} /><input aria-label="Search students" placeholder="Search by name, admission number, class or email" value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} /></div>
            <div className="principal-table-wrap"><table className="principal-table"><thead><tr><th>Student</th><th>Admission No.</th><th>Class / Section</th><th>Parent</th><th>Status</th><th>Actions</th></tr></thead><tbody>{filteredStudents.map((student) => <tr key={student._id}><td><strong>{studentName(student)}</strong><small>{student.user?.email || ""}</small></td><td>{student.admissionNumber || "—"}</td><td>{student.className || student.classId?.name || "Not assigned"}<small>{student.section || "—"} · {student.academicYear || ""}</small></td><td>{student.parent?.name || "Not linked"}<small>{student.parent?.email || ""}</small></td><td><span className={`principal-status principal-status-${student.status || "active"}`}>{student.status || "active"}</span></td><td><div className="principal-actions"><button type="button" onClick={() => openProgressCard(student)}><FileBadge size={13} /> Progress</button><button type="button" onClick={() => openClassAssignment(student)}><GraduationCap size={13} /> Class</button></div></td></tr>)}</tbody></table>{!filteredStudents.length && <EmptyState title="No students found" detail="Try another search term or add students through the student administration workflow." />}</div>
          </section>
          </>}

          {activeSection === "teachers" && <>
            <section className="principal-card">
              <CardHeading icon={UserRoundCog} title="Create teacher account" />
              <form className="principal-teacher-form" onSubmit={createTeacher}>
                <label>Teacher name<input required maxLength={120} value={teacherForm.name} onChange={(event) => setTeacherForm({ ...teacherForm, name: event.target.value })} /></label>
                <label>Email address<input type="email" required maxLength={180} value={teacherForm.email} onChange={(event) => setTeacherForm({ ...teacherForm, email: event.target.value })} /></label>
                
                <label>Phone<input value={teacherForm.phone} onChange={(event) => setTeacherForm({ ...teacherForm, phone: event.target.value })} /></label>
                <label>Gender<select value={teacherForm.gender} onChange={(event) => setTeacherForm({ ...teacherForm, gender: event.target.value })}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></label>
                <label>Date of birth<input type="date" value={teacherForm.dateOfBirth} onChange={(event) => setTeacherForm({ ...teacherForm, dateOfBirth: event.target.value })} /></label>
                <label>Designation<input value={teacherForm.designation} onChange={(event) => setTeacherForm({ ...teacherForm, designation: event.target.value })} /></label>
                
                <label>Joining date<input type="date" value={teacherForm.joiningDate} onChange={(event) => setTeacherForm({ ...teacherForm, joiningDate: event.target.value })} /></label>
                <label>Employment type<select value={teacherForm.employmentType} onChange={(event) => setTeacherForm({ ...teacherForm, employmentType: event.target.value })}><option value="full_time">Full time</option><option value="part_time">Part time</option><option value="contract">Contract</option><option value="temporary">Temporary</option></select></label>
                <label>Qualification<input value={teacherForm.qualification} onChange={(event) => setTeacherForm({ ...teacherForm, qualification: event.target.value })} /></label>
                <label>Experience (years)<input type="number" min="0" value={teacherForm.experienceYears} onChange={(event) => setTeacherForm({ ...teacherForm, experienceYears: event.target.value })} /></label>
                <label>Employee ID<input value={teacherForm.employeeId} onChange={(event) => setTeacherForm({ ...teacherForm, employeeId: event.target.value })} /></label>
                <label>Emergency contact<input value={teacherForm.emergencyContact} onChange={(event) => setTeacherForm({ ...teacherForm, emergencyContact: event.target.value })} /></label>
                <label className="principal-field-wide">Address<input value={teacherForm.address} onChange={(event) => setTeacherForm({ ...teacherForm, address: event.target.value })} /></label>
                <button type="submit" disabled={teacherSaving}><UserRoundCog size={15} /> {teacherSaving ? "Saving…" : "Create teacher"}</button>
              </form>
              <p className="principal-muted">The teacher receives an activation link by email and creates their own password. Assign subjects through Subject Management.</p>
            </section>
            <section className="principal-card">
            <CardHeading icon={UserRoundCog} title="Teacher directory" />
            <div className="principal-search"><Search size={16} /><input aria-label="Search teachers" placeholder="Search by teacher name or email" value={teacherSearch} onChange={(event) => setTeacherSearch(event.target.value)} /></div>
            <div className="principal-table-wrap"><table className="principal-table"><thead><tr><th>Teacher</th><th>Email</th><th>Assigned subjects</th><th>Account status</th><th>Action</th></tr></thead><tbody>{filteredTeachers.map((teacher) => <tr key={teacher._id}><td><strong>{teacher.name}</strong></td><td>{teacher.email}</td><td>{subjectCountFor(teacher._id)}</td><td><span className={`principal-status ${teacher.isActive ? "principal-status-active" : "principal-status-inactive"}`}>{teacher.isActive ? "Active" : "Inactive"}</span></td><td><button type="button" className="principal-toggle-user" disabled={teacherSaving} onClick={() => toggleTeacherStatus(teacher)}>{teacher.isActive ? "Deactivate" : "Activate"}</button></td></tr>)}</tbody></table>{!filteredTeachers.length && <EmptyState title="No teachers found" detail="Teacher accounts will appear here when created by administration." />}</div>
            <p className="principal-muted">Subject counts are based on subject records returned by the subject directory. Assign or change a teacher's subjects through Subject Management.</p>
            </section>
          </>}

          {activeSection === "academics" && <section className="principal-card"><CardHeading icon={GraduationCap} title="Academic oversight" /><div className="principal-stats-grid compact"><Stat icon={Users} label="Students" value={data.students.length} /><Stat icon={CalendarCheck} label="Classes" value={data.classes.length} /><Stat icon={BookOpenCheck} label="Examinations" value={data.exams.length} /></div><div className="principal-table-wrap"><table className="principal-table"><thead><tr><th>Examination</th><th>Class</th><th>Subject</th><th>Date</th><th>Status</th></tr></thead><tbody>{data.exams.map((exam) => <tr key={exam._id}><td>{exam.title}</td><td>{exam.classId?.name || "—"}</td><td>{exam.subjectId?.name || "—"}</td><td>{dateLabel(exam.examDate)}</td><td>{exam.resultsPublished ? "Published" : exam.status || "Scheduled"}</td></tr>)}</tbody></table>{data.exams.length === 0 && <EmptyState title="No exams scheduled" detail="Examinations created by authorized staff will appear here." />}</div></section>}
          {activeSection === "classes" && <ClassManagementWorkspace token={token} role="principal" />}
          {activeSection === "subjects" && <>
            <section className="principal-card"><CardHeading icon={BookOpen} title="Assign subjects to teachers" />
              <form className="principal-notice-form" onSubmit={createSubjectAssignment}>
                <label>Subject name<input required value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} /></label>
                <label>Subject code<input required value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value.toUpperCase() })} /></label>
                <label>Class<select required value={subjectForm.classId} onChange={(e) => setSubjectForm({ ...subjectForm, classId: e.target.value, sectionId: "" })}><option value="">Select class</option>{data.classes.filter((item) => item.status === "active").map((item) => <option key={item._id} value={item._id}>{item.name} · {item.academicYear}</option>)}</select></label>
                <label>Section<select required disabled={!subjectForm.classId} value={subjectForm.sectionId} onChange={(e) => setSubjectForm({ ...subjectForm, sectionId: e.target.value })}><option value="">Select section</option>{(data.classes.find((item) => String(item._id) === subjectForm.classId)?.sections || []).map((section) => <option key={section._id} value={section._id}>{section.name}</option>)}</select></label>
                <label>Teacher<select required value={subjectForm.teacherId} onChange={(e) => setSubjectForm({ ...subjectForm, teacherId: e.target.value })}><option value="">Select teacher</option>{data.teachers.map((teacher) => <option key={teacher._id} value={teacher._id}>{teacher.name} · {teacher.email}</option>)}</select></label>
                <label>Description<input value={subjectForm.description} onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })} /></label>
                <button type="submit"><Save size={15} /> Save subject assignment</button>
              </form>
            </section>
            <section className="principal-card"><CardHeading icon={BookOpenCheck} title="Current teacher assignments" /><div className="principal-table-wrap"><table className="principal-table"><thead><tr><th>Subject</th><th>Code</th><th>Class</th><th>Teacher</th><th>Academic year</th><th>Actions</th></tr></thead><tbody>{data.subjects.map((subject) => <tr key={subject._id}><td>{subject.name}</td><td>{subject.code}</td><td>{subject.classId?.name || "—"}</td><td>{subject.teacherId?.name || "—"}</td><td>{subject.academicYear}</td><td><button type="button" onClick={async()=>{const name=window.prompt("Subject name",subject.name);if(name===null)return;const code=window.prompt("Subject code",subject.code);if(code===null)return;try{await axios.patch(`${API_BASE}/subjects/${subject._id}`,{name,code},{headers});await loadData();}catch(e){setError(e.response?.data?.message||"Unable to update subject.");}}}>Edit</button> <button type="button" onClick={async()=>{if(!window.confirm(`Archive ${subject.name}?`))return;try{await axios.delete(`${API_BASE}/subjects/${subject._id}`,{headers});await loadData();}catch(e){setError(e.response?.data?.message||"Unable to archive subject.");}}}>Delete</button></td></tr>)}</tbody></table></div></section>
          </>}
          {activeSection === "materials" && (
            <StudyMaterialsManager
              token={token}
              role="principal"
              classes={data.classes}
              subjects={data.subjects}
            />
          )}
          {activeSection === "certificates" && <section className="principal-card"><CardHeading icon={Award} title="Certificate requests and issued records" /><div className="principal-table-wrap"><table className="principal-table"><thead><tr><th>Certificate</th><th>Student</th><th>Certificate number</th><th>Issue date</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.certificates.map((certificate) => <tr key={certificate._id}><td>{certificate.title}</td><td>{certificate.studentName || certificate.student?.user?.name || "Student"}</td><td>{certificate.certificateNumber}</td><td>{dateLabel(certificate.issueDate)}</td><td>{certificate.status}</td><td>{certificate.status === "pending" ? <button type="button" onClick={() => approveCertificate(certificate)}>Approve & issue</button> : certificate.status === "active" ? <button type="button" onClick={() => downloadCertificate(certificate)}><Download size={14}/> Download</button> : "—"}</td></tr>)}</tbody></table>{!data.certificates.length && <EmptyState title="No certificate requests" detail="Certificates prepared by authorized office staff will appear here for approval." />}</div></section>}

          {activeSection === "years" && <>
            <section className="principal-card"><CardHeading icon={CalendarRange} title="Create academic year" /><form className="principal-notice-form" onSubmit={createAcademicYear}><label>Academic year<input required pattern="[0-9]{4}-[0-9]{4}" value={yearForm.name} onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })} /></label><label>Start date<input type="date" required value={yearForm.startDate} onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })} /></label><label>End date<input type="date" required value={yearForm.endDate} onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })} /></label><button type="submit"><Save size={15} /> Create year</button></form></section>
            <section className="principal-card"><CardHeading icon={CalendarRange} title="Academic year history" /><div className="principal-table-wrap"><table className="principal-table"><thead><tr><th>Academic year</th><th>Start</th><th>End</th><th>Status</th><th>Action</th></tr></thead><tbody>{data.academicYears.map((year) => <tr key={year._id}><td>{year.name}</td><td>{dateLabel(year.startDate)}</td><td>{dateLabel(year.endDate)}</td><td>{year.status}</td><td>{year.status !== "current" && <button type="button" onClick={() => makeCurrentYear(year)}>Set current</button>}</td></tr>)}</tbody></table>{!data.academicYears.length && <EmptyState title="No academic years configured" detail="Create the first academic year to organize classes and promotions." />}</div></section>
          </>}
          {activeSection === "timetable" && <TimetableManager token={token} role="principal" />}
          {activeSection === "expenses" && <ProgramExpenses token={token} role="principal" />}

          {activeSection === "leaves" && <section className="principal-card"><CardHeading icon={CalendarCheck} title="Leave requests and approvals" /><p className="principal-muted">Principal approval is required for teacher leave. The Principal can also approve non-teaching staff leave.</p><div className="principal-leave-list">{data.leaves.map((leave) => <article key={leave._id} className="principal-leave-card"><div className="principal-leave-top"><div><strong>{leave.user?.name || "Staff member"}</strong><span>{leave.user?.role || "Staff"} · {leave.leaveType}</span></div><b className={`leave-status leave-${leave.status}`}>{leave.status}</b></div><p>{leave.reason}</p><small>{dateLabel(leave.startDate)} – {dateLabel(leave.endDate)}</small>{leave.status === "pending" && <div className="principal-row-actions"><button type="button" disabled={reviewingId===leave._id} onClick={()=>reviewLeave(leave,"approved")}>Approve</button><button type="button" disabled={reviewingId===leave._id} onClick={()=>reviewLeave(leave,"rejected")}>Reject</button></div>}</article>)}{data.leaves.length === 0 && <EmptyState title="No leave requests" detail="There are no leave records to review." />}</div></section>}
          {activeSection === "regularization" && <section className="principal-card"><CardHeading icon={CalendarCheck} title="Attendance regularization"/><p className="principal-muted">Review teacher and staff requests. Teacher requests are reviewed by the Principal; non-teaching staff requests may be reviewed by HR or the Principal.</p>{data.regularizations.map((item)=><article className="principal-leave-card" key={item._id}><div className="principal-leave-top"><div><strong>{item.employee?.name || "Employee"}</strong><span>{item.employee?.role} · {dateLabel(item.date)}</span></div><b className={`leave-status leave-${item.status}`}>{item.status}</b></div><p>{item.reason}</p><small>{item.workLocation ? `Work location: ${item.workLocation} · ` : ""}{item.checkInTime ? `Check-in: ${item.checkInTime} · ` : ""}{item.checkOutTime ? `Check-out: ${item.checkOutTime}` : ""}</small>{item.status === "pending" && <div className="principal-row-actions"><button type="button" onClick={async()=>{try{await axios.patch(`${API_BASE}/attendance-regularization/${item._id}/review`,{status:"approved",reviewNote:"Approved by Principal"},{headers});await loadData();}catch(e){setError(e.response?.data?.message||"Unable to approve request.");}}}>Approve</button><button type="button" onClick={async()=>{try{await axios.patch(`${API_BASE}/attendance-regularization/${item._id}/review`,{status:"rejected",reviewNote:"Rejected by Principal"},{headers});await loadData();}catch(e){setError(e.response?.data?.message||"Unable to reject request.");}}}>Reject</button></div>}</article>)}{!data.regularizations.length&&<EmptyState title="No regularization requests" detail="Attendance correction requests will appear here."/>}</section>}
          {activeSection === "profile" && <section className="principal-card"><MyProfile token={token}/></section>}
          {activeSection === "myAttendance" && <PrincipalSelfAttendance token={token}/>}

          {activeSection === "fees" && <section className="principal-card"><CardHeading icon={Wallet} title="Fee collection overview" /><div className="principal-stats-grid compact"><Stat icon={Wallet} label="Total assigned" value={money(totalFees)} /><Stat icon={CheckCircle2} label="Collected" value={money(totalPaid)} /><Stat icon={Clock} label="Outstanding" value={money(Math.max(0, totalFees - totalPaid))} /></div><div className="principal-table-wrap"><table className="principal-table"><thead><tr><th>Student</th><th>Fee</th><th>Due date</th><th>Amount</th><th>Paid</th><th>Status</th></tr></thead><tbody>{data.fees.map((fee) => <tr key={fee._id}><td>{fee.student?.user?.name || "Student"}</td><td>{fee.title}</td><td>{dateLabel(fee.dueDate)}</td><td>{money(fee.amount)}</td><td>{money(fee.paidAmount)}</td><td>{fee.status}</td></tr>)}</tbody></table></div></section>}
          {activeSection === "notices" && <div className="principal-notice-layout"><section className="principal-card"><CardHeading icon={Bell} title="Publish a school notice" /><form className="principal-notice-form" onSubmit={publishNotice}><label>Title<input name="title" required maxLength={180} /></label><label>Message<textarea name="body" rows={5} required maxLength={10000} /></label><div className="principal-form-pair"><label>Audience<select name="audience"><option value="all">Everyone</option><option value="teacher">Teachers</option><option value="student">Students</option><option value="parent">Parents</option><option value="hr">HR</option><option value="clerk">Clerk</option></select></label><label>Priority<select name="priority"><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select></label></div><button type="submit">Publish notice <ArrowUpRight size={15} /></button></form></section><section className="principal-card"><CardHeading icon={Bell} title="Recent notices" />{data.notices.map((item) => <article className="principal-notice-item" key={item._id}><strong>{item.title}</strong><span>{dateLabel(item.publishedAt)} · {item.priority}</span><p>{item.body}</p></article>)}{data.notices.length === 0 && <EmptyState title="No notices" detail="Published notices will appear here." />}</section></div>}
          <footer className="principal-footer">School Management System · Principal workspace</footer>
        </section>
      </main>

      {progressLoading && <div className="principal-modal-backdrop"><div className="principal-modal"><div className="principal-modal-heading"><h2>Student progress card</h2><button type="button" onClick={() => setProgressLoading(false)} aria-label="Close"><X size={18} /></button></div><p className="principal-muted">Loading academic records…</p></div></div>}
      {progressCard && <div className="principal-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setProgressCard(null); }}><section className="principal-modal" role="dialog" aria-modal="true" aria-labelledby="progress-title"><div className="principal-modal-heading"><div><p>ACADEMIC RECORD</p><h2 id="progress-title">Student Progress Card</h2></div><button type="button" onClick={() => setProgressCard(null)} aria-label="Close progress card"><X size={18} /></button></div><div className="principal-progress-profile"><strong>{studentName(progressCard.student || {})}</strong><span>{progressCard.student?.admissionNumber || "No admission number"} · {progressCard.student?.className || "Class not assigned"} · Section {progressCard.student?.section || "—"}</span><small>{progressCard.student?.user?.email || ""} · Academic year {progressCard.student?.academicYear || "—"}</small></div><div className="principal-progress-stats"><ProgressStat label="Attendance" value={percentage(progressCard.summary.attendance.percentage)} detail={`${progressCard.summary.attendance.present}/${progressCard.summary.attendance.total} sessions present`} /><ProgressStat label="Exam average" value={percentage(progressCard.summary.examinations.averagePercentage)} detail={`${progressCard.summary.examinations.marksObtained}/${progressCard.summary.examinations.totalMarks} marks`} /><ProgressStat label="Assignment average" value={percentage(progressCard.summary.assignments.averagePercentage)} detail={`${progressCard.summary.assignments.marksAwarded}/${progressCard.summary.assignments.totalMarks} marks`} /></div><div className="principal-progress-section"><h3>Examination results</h3>{progressCard.examResults?.length ? <div className="principal-table-wrap"><table className="principal-table"><thead><tr><th>Exam</th><th>Subject</th><th>Date</th><th>Marks</th><th>Result visibility</th></tr></thead><tbody>{progressCard.examResults.map((result) => <tr key={result._id}><td>{result.examId?.title || "Examination"}</td><td>{result.examId?.subjectId?.name || "—"}</td><td>{dateLabel(result.examId?.examDate)}</td><td>{result.marksObtained} / {result.examId?.totalMarks ?? "—"}</td><td>{result.examId?.resultsPublished ? "Published" : "Not published"}</td></tr>)}</tbody></table></div> : <p className="principal-muted">No examination marks have been recorded.</p>}</div><div className="principal-progress-section"><h3>Graded assignments</h3>{progressCard.assignmentResults?.length ? <div className="principal-table-wrap"><table className="principal-table"><thead><tr><th>Assignment</th><th>Subject</th><th>Due date</th><th>Marks</th></tr></thead><tbody>{progressCard.assignmentResults.map((result) => <tr key={result._id}><td>{result.assignmentId?.title || "Assignment"}</td><td>{result.assignmentId?.subjectId?.name || "—"}</td><td>{dateLabel(result.assignmentId?.dueDate)}</td><td>{result.marksAwarded} / {result.assignmentId?.totalMarks ?? "—"}</td></tr>)}</tbody></table></div> : <p className="principal-muted">No graded assignments have been recorded.</p>}</div><p className="principal-modal-footnote">Generated {dateLabel(progressCard.generatedAt)} · Internal school record</p></section></div>}

      {editingStudent && <div className="principal-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingStudent(null); }}><section className="principal-modal principal-assignment-modal" role="dialog" aria-modal="true" aria-labelledby="assign-title"><div className="principal-modal-heading"><div><p>STUDENT ADMINISTRATION</p><h2 id="assign-title">Promote / assign class and section</h2></div><button type="button" onClick={() => setEditingStudent(null)} aria-label="Close"><X size={18} /></button></div><p className="principal-muted">Student: <strong>{studentName(editingStudent)}</strong></p><form className="principal-notice-form" onSubmit={saveClassAssignment}><label>Class<select required value={classAssignment.classId} onChange={(event) => setClassAssignment({ classId: event.target.value, sectionId: "" })}><option value="">Select class</option>{data.classes.filter((item) => item.status === "active").map((item) => <option key={item._id} value={item._id}>{item.name} · {item.academicYear}</option>)}</select></label><label>Section<select required disabled={!classAssignment.classId} value={classAssignment.sectionId} onChange={(event) => setClassAssignment((current) => ({ ...current, sectionId: event.target.value }))}><option value="">Select section</option>{(selectedAssignmentClass?.sections || []).map((section) => <option key={section._id} value={section._id}>{section.name} · Capacity {section.capacity}</option>)}</select></label><button type="submit" disabled={savingAssignment || !classAssignment.sectionId}><Save size={15} />{savingAssignment ? "Saving…" : "Save promotion"}</button></form></section></div>}
    </div>
  );
}

function Stat({ icon: Icon, label, value }) { return <article className="principal-stat"><span><Icon size={19} /></span><p>{label}</p><strong>{value}</strong></article>; }
function ProgressStat({ label, value, detail }) { return <article className="principal-progress-stat"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>; }
function CardHeading({ icon: Icon, title, action }) { return <div className="principal-card-heading"><h2><Icon size={19} />{title}</h2>{action && <button type="button" onClick={action}>View <ArrowUpRight size={14} /></button>}</div>; }
function EmptyState({ title, detail }) { return <div className="principal-empty"><strong>{title}</strong><p>{detail}</p></div>; }
