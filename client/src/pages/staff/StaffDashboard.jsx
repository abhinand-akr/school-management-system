import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  LayoutDashboard, Users, GraduationCap, BriefcaseBusiness, Wallet,
  CalendarDays, FileCheck2, FileBadge, ClipboardList, Megaphone, Mail,
  RefreshCw, LogOut, Search, Plus, CheckCircle2, AlertCircle, Clock,
  Building2, UserRound, ShieldCheck, X, BookOpen,
} from "lucide-react";
import FeeManagement from "../admin/FeeManagement";
import TimetableManager from "../../components/TimetableManager";
import ProgramExpenses from "../../components/ProgramExpenses";
import StudentRegistrationForm from "../../components/StudentRegistrationForm";
import MyProfile from "../../components/MyProfile";
import ClassManagementWorkspace from "../../components/ClassManagementWorkspace";
import { AppShell } from "../../components/ui/AppShell";
import { BarChartCard } from "../../components/ui/BarChartCard";
import { DonutCard } from "../../components/ui/DonutCard";
import "./StaffDashboard.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const hrNavigation = [
  ["Overview", LayoutDashboard], ["My Profile", UserRound], ["My Attendance", CalendarDays], ["Employee Directory", Users],
  ["Recruitment", BriefcaseBusiness], ["Payroll", Wallet],
  ["Staff Attendance", CalendarDays], ["Leave & Requests", Clock], ["Attendance Regularization", FileCheck2],
  ["Document Management", FileCheck2], ["Program Expense Approvals", Wallet], ["Notices & Email", Mail],
];
const clerkNavigation = [
  ["Overview", LayoutDashboard], ["My Profile", UserRound], ["My Attendance", CalendarDays], ["Student List", GraduationCap],
  ["Teacher List", Users], ["Subject Management", BookOpen], ["Fee Collection", Wallet], ["Certificates", FileBadge],
  ["Document Verification", FileCheck2], ["Class Management", Building2],
  ["Timetable Management", CalendarDays], ["Program Expenses", Wallet], ["Leave & Requests", Clock], ["Attendance Regularization", FileCheck2], ["Notices & Email", Mail],
];
const leaveTypes = ["casual", "sick", "annual", "unpaid", "emergency", "other"];
const jobStatuses = ["received", "shortlisted", "interview", "offered", "hired", "rejected"];
const documentCategories = ["identity", "qualification", "employment", "medical", "admission", "proof_of_address", "other"];
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const dateLabel = (value) => { if (!value) return "—"; const d = new Date(value); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); };
const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value || 0));
const personName = (person) => person?.user?.name || person?.name || person?.employee?.name || "Staff member";

export default function StaffDashboard({ token, role, onLogout }) {
  const isHR = role === "hr";
  const navigation = isHR ? hrNavigation : clerkNavigation;
  const [activeTab, setActiveTab] = useState("Overview");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const actionInFlightRef = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [parentEmails, setParentEmails] = useState({});
  const [studentClassChanges, setStudentClassChanges] = useState({});
  const [people, setPeople] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [staffAttendance, setStaffAttendance] = useState([]);
  const [myAttendance, setMyAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [regularizations, setRegularizations] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [notices, setNotices] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [reload, setReload] = useState(0);

  const [leaveForm, setLeaveForm] = useState({ leaveType: "casual", startDate: today(), endDate: today(), reason: "" });
  const [regularizationForm, setRegularizationForm] = useState({ date: today(), requestedStatus: "present", reason: "", workLocation: "", checkInTime: "", checkOutTime: "" });
  const [jobForm, setJobForm] = useState({ title: "", department: "Teaching", description: "", employmentType: "full_time", location: "School campus", closingDate: "", status: "draft" });
  const [payrollForm, setPayrollForm] = useState({ employeeId: "", period: new Date().toISOString().slice(0, 7), basicPay: "", allowances: "0", deductions: "0", notes: "" });
  const [attendanceForm, setAttendanceForm] = useState({ employeeId: "", date: today(), status: "present", notes: "" });
  const [documentForm, setDocumentForm] = useState({ title: "", category: "qualification", file: null });
  const [noticeForm, setNoticeForm] = useState({ title: "", body: "", audience: "all", priority: "normal", status: "published" });
  const [certificateForm, setCertificateForm] = useState({ studentId: "", certificateType: "completion", title: "Certificate of Completion", description: "", issueDate: today() });
  const [subjectForm, setSubjectForm] = useState({ name: "", code: "", classId: "", sectionId: "", teacherId: "", description: "" });

  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true); setError("");
    const get = async (path, key, setter) => {
      try { const response = await axios.get(`${API_BASE}${path}`, { headers }); setter(response.data?.[key] || []); }
      catch (requestError) { setter([]); if (["Employee Directory", "Student List", "Teacher List", "Recruitment", "Payroll", "Staff Attendance", "Leave & Requests", "Attendance Regularization", "Document Management", "Program Expense Approvals", "Notices & Email", "Certificates", "Document Verification", "Class Management"].includes(activeTab)) throw requestError; }
    };
    try {
      if (activeTab === "My Attendance" || activeTab === "Overview") { const a = await axios.get(`${API_BASE}/operations/staff-attendance/mine`, { headers }); setMyAttendance(a.data?.records || []); }
      if (isHR) {
        if (activeTab === "Employee Directory" || activeTab === "Overview") {
          const [t, h, c] = await Promise.all([
            axios.get(`${API_BASE}/operations/people?role=teacher`, { headers }),
            axios.get(`${API_BASE}/operations/people?role=hr`, { headers }),
            axios.get(`${API_BASE}/operations/people?role=clerk`, { headers }),
          ]);
          setTeachers(t.data?.people || []); setPeople([...(h.data?.people || []), ...(c.data?.people || [])]);
        }
        if (activeTab === "Recruitment" || activeTab === "Overview") {
          const [j, a] = await Promise.all([axios.get(`${API_BASE}/operations/jobs`, { headers }), axios.get(`${API_BASE}/operations/job-applications`, { headers })]);
          setJobs(j.data?.jobs || []); setApplications(a.data?.applications || []);
        }
        if (activeTab === "Payroll" || activeTab === "Overview") await get("/operations/payroll", "records", setPayroll);
        if (activeTab === "Staff Attendance" || activeTab === "Overview") await get("/operations/staff-attendance", "records", setStaffAttendance);
        if (activeTab === "Leave & Requests" || activeTab === "Overview") await get("/leaves", "leaves", setLeaves);
        if (activeTab === "Attendance Regularization" || activeTab === "Overview") await get("/attendance-regularization", "requests", setRegularizations);
        if (activeTab === "Document Management" || activeTab === "Overview") {
          const d = await axios.get(`${API_BASE}/operations/documents`, { headers });
          setDocuments(d.data?.documents || []);
        }
        if (activeTab === "Overview") {
          const e = await axios.get(`${API_BASE}/operations/expenses`, { headers });
          setExpenses(e.data?.claims || []);
        }
      } else {
        if (activeTab === "Student List" || activeTab === "Certificates" || activeTab === "Document Verification" || activeTab === "Overview") {
          const response = await axios.get(`${API_BASE}/operations/people?role=student`, { headers }); setStudents(response.data?.people || []);
        }
        if (activeTab === "Student List" || activeTab === "Overview") await get("/classes", "classes", setClasses);
        if (activeTab === "Teacher List" || activeTab === "Overview") await get("/operations/people?role=teacher", "people", setTeachers);
        if (activeTab === "Certificates" || activeTab === "Overview") await get("/certificates", "certificates", setCertificates);
        if (activeTab === "Class Management" || activeTab === "Overview") { await get("/classes", "classes", setClasses); const t = await axios.get(`${API_BASE}/operations/people?role=teacher`, { headers }); setTeachers(t.data?.people || []); }
        if (activeTab === "Document Verification" || activeTab === "Overview") await get("/operations/documents", "documents", setDocuments);
        if (activeTab === "Notices & Email" || activeTab === "Overview") await get("/operations/notices", "notices", setNotices);
        if (activeTab === "Leave & Requests" || activeTab === "Overview") await get("/leaves/my", "leaves", setLeaves);
        if (activeTab === "Attendance Regularization" || activeTab === "Overview") await get("/attendance-regularization", "requests", setRegularizations);
        if (activeTab === "Subject Management") {
          const [classResponse, teacherResponse, subjectResponse] = await Promise.all([
            axios.get(`${API_BASE}/classes`, { headers }),
            axios.get(`${API_BASE}/operations/people?role=teacher`, { headers }),
            axios.get(`${API_BASE}/subjects`, { headers }),
          ]);
          setClasses(classResponse.data?.classes || []);
          setTeachers((teacherResponse.data?.people || []).filter((teacher) => teacher.isActive));
          setSubjects(subjectResponse.data?.subjects || []);
        }
      }
      if (isHR && (activeTab === "Notices & Email" || activeTab === "Overview")) await get("/operations/notices", "notices", setNotices);
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Unable to load ${activeTab.toLowerCase()}. Check role permissions and the API connection.`);
    } finally { setLoading(false); }
  }, [token, headers, isHR, activeTab, reload]);

  useEffect(() => { loadData(); }, [loadData]);
  const filtered = (list) => list.filter((item) => JSON.stringify(item).toLowerCase().includes(query.toLowerCase()));

  async function runAction(action, successMessage = "Saved successfully.") {
    if (actionInFlightRef.current) return;
    actionInFlightRef.current = true;
    setSaving(true); setError(""); setNotice("");
    try { const result = await action(); setNotice(typeof result === "string" ? result : successMessage); setReload((n) => n + 1); }
    catch (e) { setError(e.response?.data?.message || e.message || "The request failed."); }
    finally { actionInFlightRef.current = false; setSaving(false); }
  }

  async function createSubject(event) {
    event.preventDefault();
    await runAction(async () => {
      const response = await axios.post(`${API_BASE}/subjects`, subjectForm, { headers });
      setSubjectForm({ name: "", code: "", classId: "", sectionId: "", teacherId: "", description: "" });
      return response.data?.message || "Subject created successfully.";
    }, "Subject created successfully.");
  }

  async function readFile(file) {
    return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result || "")); reader.onerror = () => reject(new Error("Could not read the selected file.")); reader.readAsDataURL(file); });
  }

  async function createDocument(event) {
    event.preventDefault();
    if (!documentForm.file) { setError("Choose a document file first."); return; }
    if (documentForm.file.size > 2 * 1024 * 1024) { setError("Documents must be 2 MB or smaller."); return; }
    if (!["application/pdf", "image/jpeg", "image/png", "text/plain"].includes(documentForm.file.type)) { setError("Upload a PDF, JPEG, PNG, or TXT file."); return; }
    await runAction(async () => { await axios.post(`${API_BASE}/operations/documents`, { title: documentForm.title, category: documentForm.category, fileName: documentForm.file.name, mimeType: documentForm.file.type, fileData: await readFile(documentForm.file) }, { headers }); setDocumentForm({ title: "", category: "qualification", file: null }); }, "Document submitted.");
  }

  async function createNotice(event) {
    event.preventDefault();
    await runAction(async () => { const response = await axios.post(`${API_BASE}/operations/notices`, { ...noticeForm, audience: [noticeForm.audience] }, { headers }); const outcome = response.data?.emailNotifications; setNoticeForm((f) => ({ ...f, title: "", body: "" })); return outcome ? `Notice published. Email sent: ${outcome.sent}; failed: ${outcome.failed}.` : "Notice saved."; }, "Notice saved.");
  }

  function renderMyProfile() { return <><PageHeading title="My Profile" subtitle="View and update your account information."/><section className="staff-panel"><MyProfile token={token}/></section></>; }
  function renderMyAttendance() { return <><PageHeading title="My Attendance" subtitle="Mark your own attendance and request regularization if you cannot mark it."/><section className="staff-panel"><button className="staff-primary-button" disabled={myAttendance.some(item=>dateLabel(item.date)===dateLabel(today()))} onClick={()=>runAction(()=>axios.post(`${API_BASE}/operations/staff-attendance/mine`,{date:today()},{headers}),"Your attendance has been marked.")}><CheckCircle2 size={16}/> Mark today's attendance</button><p>If you work at another institute location or cannot mark attendance, submit a regularization request.</p></section><section className="staff-panel"><h2>My attendance history</h2>{myAttendance.map(item=><article className="staff-record-row" key={item._id}><div><strong>{dateLabel(item.date)}</strong><span>{item.notes || "No location note"}</span></div><span className="staff-status success">{item.status}</span></article>)}{!myAttendance.length&&<Empty title="No attendance records" detail="Your attendance records will appear here."/>}</section></>; }

  function renderOverview() {
    const metrics = isHR ? [
      ["Teachers", teachers.length, GraduationCap], ["Other staff", people.length, Users], ["Open vacancies", jobs.filter((j) => j.status === "published").length, BriefcaseBusiness], ["Pending leave", leaves.filter((l) => l.status === "pending").length, Clock], ["Expenses awaiting review", expenses.filter((item) => item.status === "submitted").length, Wallet],
    ] : [
      ["Students", students.length, GraduationCap], ["Teachers", teachers.length, Users], ["Certificates", certificates.length, FileBadge], ["Classes", classes.length, Building2],
    ];
    const chartData = isHR ? [
      { name: "Teachers", value: teachers.length },
      { name: "Staff", value: people.length },
      { name: "Vacancies", value: jobs.filter((j) => j.status === "published").length },
    ] : [
      { name: "Students", value: students.length },
      { name: "Teachers", value: teachers.length },
      { name: "Classes", value: classes.length },
    ];
    const donutData = isHR ? [
      { name: "Pending Leave", value: leaves.filter((l) => l.status === "pending").length },
      { name: "Pending Expenses", value: expenses.filter((item) => item.status === "submitted").length },
    ] : [
      { name: "Certificates", value: certificates.length },
      { name: "Classes", value: classes.length },
    ];
    return <>
      <div className="staff-page-heading">
        <div>
          <p className="staff-eyebrow">SCHOOL OPERATIONS</p>
          <h1>{isHR ? "HR Overview" : "Clerk Overview"}</h1>
          <p>{isHR ? "People, recruitment, attendance, payroll and employee requests." : "Student records, fees, certificates and daily office operations."}</p>
        </div>
        <button className="staff-secondary-button" onClick={() => setReload((n) => n + 1)} type="button"><RefreshCw size={16}/> Refresh</button>
      </div>
      <div className="staff-stats-grid">{metrics.map(([label,value,Icon])=><article className="staff-stat-card" key={label}><span className="staff-stat-icon"><Icon size={20}/></span><span>{label}</span><strong>{value}</strong></article>)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 24, marginBottom: 24 }}>
        <BarChartCard title={isHR ? "Staff Overview" : "Students & Classes"} data={chartData} height={220} />
        <DonutCard title={isHR ? "Pending Approvals" : "Certificates & Classes"} data={donutData} height={220} />
      </div>
      <section className="staff-panel"><h2>Quick actions</h2><div className="staff-quick-actions">{navigation.filter(([label])=>label!=="Overview").slice(0,6).map(([label,Icon])=><button key={label} type="button" onClick={()=>setActiveTab(label)}><Icon size={19}/>{label}</button>)}</div></section>
    </>;
  }

  function renderDirectory(list, title) {
    const values = filtered(list);
    const isStudentList = title === "Student List";
    return (
      <>
        <PageHeading title={title} subtitle={isStudentList ? "Register students, automatically link guardians, and review student records." : "Search records and review account status."} />
        {isStudentList && <StudentRegistrationForm token={token} onRegistered={() => setReload((n) => n + 1)} compact />}
        <div className="staff-toolbar">
          <div className="staff-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name, email or status" /></div>
          <button type="button" className="staff-secondary-button" onClick={() => setReload((n) => n + 1)}><RefreshCw size={16} /> Refresh</button>
        </div>
        <div className="staff-panel">
          <div className="staff-table-wrap">
            <table className="staff-table">
              <thead><tr><th>Name</th><th>Email</th><th>{isStudentList ? "Admission number" : "Role"}</th><th>Status</th>{isStudentList && <><th>Class / Section</th><th>Parent account</th></>}</tr></thead>
              <tbody>
                {values.map((person) => {
                  const user = person.user || person;
                  return (
                    <tr key={person._id}>
                      <td>{user.name || person.name || "—"}</td>
                      <td>{user.email || person.email || "—"}</td>
                      <td>{person.admissionNumber || user.role || "—"}</td>
                      <td><span className={`staff-status ${user.isActive === false || person.status === "inactive" ? "danger" : "success"}`}>{user.isActive === false ? "Inactive" : person.status || (user.isActive === true ? "Active" : "—")}</span></td>
                      {isStudentList && (
                        <><td><div className="staff-form-grid"><select aria-label={`Class for ${user.name || person.name}`} value={studentClassChanges[person._id]?.classId || person.classId?._id || person.classId || ""} onChange={e=>{const c=classes.find(x=>String(x._id)===e.target.value);setStudentClassChanges(old=>({...old,[person._id]:{classId:e.target.value,sectionId:c?.sections?.[0]?._id||""}}));}}><option value="">Select class</option>{classes.filter(c=>c.status==="active").map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select><select aria-label={`Section for ${user.name || person.name}`} value={studentClassChanges[person._id]?.sectionId || person.sectionId || ""} onChange={e=>setStudentClassChanges(old=>({...old,[person._id]:{...(old[person._id]||{classId:person.classId?._id||person.classId||""}),sectionId:e.target.value}}))}><option value="">Select section</option>{(classes.find(c=>String(c._id)===String(studentClassChanges[person._id]?.classId || person.classId?._id || person.classId))?.sections||[]).map(section=><option key={section._id} value={section._id}>{section.name}</option>)}</select><button type="button" className="staff-small-button" disabled={saving || !(studentClassChanges[person._id]?.classId || person.classId?._id || person.classId) || !(studentClassChanges[person._id]?.sectionId || person.sectionId)} onClick={()=>runAction(async()=>{const change=studentClassChanges[person._id]||{};await axios.patch(`${API_BASE}/students/${person._id}/class`,{classId:change.classId||person.classId?._id||person.classId,sectionId:change.sectionId||person.sectionId},{headers});setStudentClassChanges(old=>({...old,[person._id]:undefined}));await loadData();},"Student class and section updated.")}>Save class</button></div></td>
                        <td>
                          <div className="staff-parent-link">
                            <span>{person.parent?.email || "Not linked"}</span>
                            <div><input type="email" aria-label={`Parent email for ${user.name || person.name || "student"}`} value={parentEmails[person._id] ?? person.parent?.email ?? ""} placeholder="parent@email.com" onChange={(event) => setParentEmails((current) => ({ ...current, [person._id]: event.target.value }))} /><button type="button" className="staff-small-button" disabled={saving} onClick={() => runAction(async () => { const parentEmail = String(parentEmails[person._id] ?? person.parent?.email ?? "").trim(); await axios.patch(`${API_BASE}/students/${person._id}/parent`, { parentEmail }, { headers }); }, "Parent account linked successfully.")}>Link</button></div>
                          </div>
                        </td></>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!values.length && <Empty title="No records found" detail="Try another search or refresh the list." />}
          </div>
        </div>
      </>
    );
  }

  function renderSubjectManagement() {
    return (
      <>
        <PageHeading title="Subject Management" subtitle="Add subjects to a class and section, and assign them to an active teacher." />
        <section className="staff-panel">
          <h2>Add subject</h2>
          <form className="staff-form-grid" onSubmit={createSubject}>
            <Field label="Subject name">
              <input required maxLength={120} value={subjectForm.name} onChange={(event) => setSubjectForm({ ...subjectForm, name: event.target.value })} />
            </Field>
            <Field label="Subject code">
              <input required maxLength={20} value={subjectForm.code} onChange={(event) => setSubjectForm({ ...subjectForm, code: event.target.value.toUpperCase() })} />
            </Field>
            <Field label="Class">
              <select required value={subjectForm.classId} onChange={(event) => setSubjectForm({ ...subjectForm, classId: event.target.value, sectionId: "" })}>
                <option value="">Select class</option>
                {classes.filter((schoolClass) => schoolClass.status === "active").map((schoolClass) => (
                  <option key={schoolClass._id} value={schoolClass._id}>{schoolClass.name} · {schoolClass.academicYear}</option>
                ))}
              </select>
            </Field>
            <Field label="Section">
              <select required disabled={!subjectForm.classId} value={subjectForm.sectionId} onChange={(event) => setSubjectForm({ ...subjectForm, sectionId: event.target.value })}>
                <option value="">Select section</option>
                {(classes.find((schoolClass) => String(schoolClass._id) === subjectForm.classId)?.sections || []).map((section) => (
                  <option key={section._id} value={section._id}>{section.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Teacher">
              <select required value={subjectForm.teacherId} onChange={(event) => setSubjectForm({ ...subjectForm, teacherId: event.target.value })}>
                <option value="">Select active teacher</option>
                {teachers.map((teacher) => (
                  <option key={teacher._id} value={teacher._id}>{teacher.name} · {teacher.email}</option>
                ))}
              </select>
            </Field>
            <Field label="Description" wide>
              <textarea rows={2} maxLength={1000} value={subjectForm.description} onChange={(event) => setSubjectForm({ ...subjectForm, description: event.target.value })} />
            </Field>
            <button className="staff-primary-button" type="submit" disabled={saving || !teachers.length}>
              <Plus size={16} /> Add subject
            </button>
          </form>
          {!teachers.length && <p>No active teachers are available to assign.</p>}
        </section>

        <section className="staff-panel">
          <h2>Subject records</h2>
          <div className="staff-table-wrap">
            <table className="staff-table">
              <thead>
                <tr><th>Subject</th><th>Code</th><th>Class</th><th>Section</th><th>Teacher</th><th>Academic year</th></tr>
              </thead>
              <tbody>
                {subjects.map((subject) => {
                  const classId = String(subject.classId?._id || subject.classId || "");
                  const sectionId = String(subject.sectionId || "");
                  const schoolClass = classes.find((item) => String(item._id) === classId);
                  const section = schoolClass?.sections?.find((item) => String(item._id) === sectionId);
                  return (
                    <tr key={subject._id}>
                      <td>{subject.name}</td>
                      <td>{subject.code}</td>
                      <td>{subject.classId?.name || schoolClass?.name || "—"}</td>
                      <td>{section?.name || "—"}</td>
                      <td>{subject.teacherId?.name || "—"}</td>
                      <td>{subject.academicYear || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!subjects.length && <Empty title="No subjects yet" detail="Add a subject above to start building the subject list." />}
          </div>
        </section>
      </>
    );
  }

  function renderRecruitment() {
    return <><PageHeading title="Recruitment" subtitle="Publish vacancies and track candidate applications."/><section className="staff-panel"><h2>Create a vacancy</h2><form className="staff-form-grid" onSubmit={(e)=>{e.preventDefault();runAction(async()=>{await axios.post(`${API_BASE}/operations/jobs`,jobForm, {headers});setJobForm({title:"",department:"Teaching",description:"",employmentType:"full_time",location:"School campus",closingDate:"",status:"draft"});},"Vacancy saved.");}}><Field label="Job title"><input required value={jobForm.title} onChange={e=>setJobForm({...jobForm,title:e.target.value})}/></Field><Field label="Department"><input required value={jobForm.department} onChange={e=>setJobForm({...jobForm,department:e.target.value})}/></Field><Field label="Employment type"><select value={jobForm.employmentType} onChange={e=>setJobForm({...jobForm,employmentType:e.target.value})}><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="temporary">Temporary</option></select></Field><Field label="Closing date"><input type="date" value={jobForm.closingDate} onChange={e=>setJobForm({...jobForm,closingDate:e.target.value})}/></Field><Field label="Status"><select value={jobForm.status} onChange={e=>setJobForm({...jobForm,status:e.target.value})}><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></select></Field><Field label="Location"><input value={jobForm.location} onChange={e=>setJobForm({...jobForm,location:e.target.value})}/></Field><Field label="Job description" wide><textarea required rows={3} value={jobForm.description} onChange={e=>setJobForm({...jobForm,description:e.target.value})}/></Field><button className="staff-primary-button" disabled={saving}><Plus size={16}/> Save vacancy</button></form></section><section className="staff-panel"><h2>Vacancies</h2><DataList items={jobs} titleKey="title" metaKey="department" statusKey="status" empty="No vacancies yet."/><h2 className="staff-subheading">Candidate applications</h2>{applications.map((app)=><article className="staff-record-row" key={app._id}><div><strong>{app.applicantName}</strong><span>{app.opening?.title || "Vacancy"} · {app.email} · {app.phone}</span>{app.coverLetter && <p>{app.coverLetter}</p>}</div><select aria-label="Application status" value={app.status} onChange={(e)=>runAction(()=>axios.patch(`${API_BASE}/operations/job-applications/${app._id}`,{status:e.target.value}, {headers}),"Application status updated.")}><option value="received">Received</option>{jobStatuses.slice(1).map(s=><option key={s} value={s}>{s}</option>)}</select></article>)}</section></>;
  }

  function renderPayroll() {
    return <><PageHeading title="Payroll" subtitle="Prepare payroll records and track approval and payment status."/><section className="staff-panel"><h2>Create payroll record</h2><form className="staff-form-grid" onSubmit={(e)=>{e.preventDefault();runAction(async()=>{await axios.post(`${API_BASE}/operations/payroll`,{...payrollForm,basicPay:Number(payrollForm.basicPay),allowances:Number(payrollForm.allowances),deductions:Number(payrollForm.deductions)}, {headers});setPayrollForm({...payrollForm,basicPay:"",allowances:"0",deductions:"0",notes:""});},"Payroll record created.");}}><Field label="Employee"><select required value={payrollForm.employeeId} onChange={e=>setPayrollForm({...payrollForm,employeeId:e.target.value})}><option value="">Select employee</option>{[...teachers,...people].map(p=><option key={p._id} value={p._id}>{p.name} · {p.email} ({p.role})</option>)}</select></Field><Field label="Pay period"><input type="month" required value={payrollForm.period} onChange={e=>setPayrollForm({...payrollForm,period:e.target.value})}/></Field><Field label="Basic pay (₹)"><input type="number" min="0" step="0.01" required value={payrollForm.basicPay} onChange={e=>setPayrollForm({...payrollForm,basicPay:e.target.value})}/></Field><Field label="Allowances (₹)"><input type="number" min="0" step="0.01" value={payrollForm.allowances} onChange={e=>setPayrollForm({...payrollForm,allowances:e.target.value})}/></Field><Field label="Deductions (₹)"><input type="number" min="0" step="0.01" value={payrollForm.deductions} onChange={e=>setPayrollForm({...payrollForm,deductions:e.target.value})}/></Field><Field label="Notes"><input value={payrollForm.notes} onChange={e=>setPayrollForm({...payrollForm,notes:e.target.value})}/></Field><button className="staff-primary-button" disabled={saving}><Plus size={16}/> Create payroll</button></form></section><section className="staff-panel"><h2>Payroll records</h2>{payroll.map((item)=><article className="staff-record-row" key={item._id}><div><strong>{personName(item.employee)} · {item.period}</strong><span>Basic {money(item.basicPay)} · Allowances {money(item.allowances)} · Deductions {money(item.deductions)}</span><b>{money(item.netPay)}</b></div><div className="staff-row-actions"><span className={`staff-status ${item.status === "paid" ? "success" : "pending"}`}>{item.status}</span>{item.status === "draft" && <button className="staff-small-button" onClick={()=>runAction(()=>axios.patch(`${API_BASE}/operations/payroll/${item._id}/status`,{status:"approved"},{headers}),"Payroll approved.")}>Approve</button>}{item.status === "approved" && <span className="staff-status pending">Awaiting admin payment confirmation</span>}</div></article>)}{!payroll.length&&<Empty title="No payroll records" detail="Create a record for an employee to get started."/>}</section></>;
  }

  function renderStaffAttendance() {
    const employeeOptions = [...teachers, ...people];
    return <><PageHeading title="Staff Attendance" subtitle="Record daily attendance for teachers and employees."/><section className="staff-panel"><form className="staff-form-grid" onSubmit={(e)=>{e.preventDefault();runAction(()=>axios.post(`${API_BASE}/operations/staff-attendance`,attendanceForm,{headers}),"Staff attendance saved.");}}><Field label="Employee"><select required value={attendanceForm.employeeId} onChange={e=>setAttendanceForm({...attendanceForm,employeeId:e.target.value})}><option value="">Select employee</option>{employeeOptions.map(p=><option key={p._id} value={p._id}>{p.name} · {p.email}</option>)}</select></Field><Field label="Date"><input type="date" required value={attendanceForm.date} onChange={e=>setAttendanceForm({...attendanceForm,date:e.target.value})}/></Field><Field label="Status"><select value={attendanceForm.status} onChange={e=>setAttendanceForm({...attendanceForm,status:e.target.value})}><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="leave">Leave</option></select></Field><Field label="Notes"><input value={attendanceForm.notes} onChange={e=>setAttendanceForm({...attendanceForm,notes:e.target.value})}/></Field><button className="staff-primary-button" disabled={saving}><CheckCircle2 size={16}/> Save attendance</button></form></section><section className="staff-panel"><h2>Recent attendance records</h2>{staffAttendance.map(item=><article className="staff-record-row" key={item._id}><div><strong>{personName(item.employee)}</strong><span>{dateLabel(item.date)} · {item.notes || "No notes"}</span></div><span className={`staff-status ${item.status === "present" ? "success" : "pending"}`}>{item.status}</span></article>)}{!staffAttendance.length&&<Empty title="No attendance records" detail="Attendance records will appear here."/>}</section></>;
  }

  function renderRegularization() {
    return <><PageHeading title="Attendance Regularization" subtitle={isHR ? "Review staff attendance correction requests." : "Request a correction to your attendance record."} />
      {!isHR && <section className="staff-panel"><h2>Submit a correction request</h2><form className="staff-form-grid" onSubmit={(e) => { e.preventDefault(); runAction(async () => { await axios.post(`${API_BASE}/attendance-regularization`, regularizationForm, { headers }); setRegularizationForm({ ...regularizationForm, reason: "", workLocation: "", checkInTime: "", checkOutTime: "" }); }, "Regularization request submitted."); }}><Field label="Attendance date"><input type="date" required value={regularizationForm.date} onChange={e => setRegularizationForm({ ...regularizationForm, date: e.target.value })} /></Field><Field label="Correct status"><select value={regularizationForm.requestedStatus} onChange={e => setRegularizationForm({ ...regularizationForm, requestedStatus: e.target.value })}><option value="present">Present</option><option value="absent">Absent</option><option value="late">Late</option><option value="leave">Leave</option></select></Field><Field label="Work location (optional)"><input value={regularizationForm.workLocation} onChange={e => setRegularizationForm({ ...regularizationForm, workLocation: e.target.value })} placeholder="Other institute / branch" /></Field><Field label="Actual check-in time"><input type="time" value={regularizationForm.checkInTime} onChange={e => setRegularizationForm({ ...regularizationForm, checkInTime: e.target.value })} /></Field><Field label="Actual check-out time"><input type="time" value={regularizationForm.checkOutTime} onChange={e => setRegularizationForm({ ...regularizationForm, checkOutTime: e.target.value })} /></Field><Field label="Reason" wide><textarea required maxLength={1000} value={regularizationForm.reason} onChange={e => setRegularizationForm({ ...regularizationForm, reason: e.target.value })} /></Field><button className="staff-primary-button" disabled={saving}><Plus size={16}/> Submit request</button></form></section>}
      <section className="staff-panel"><h2>{isHR ? "Requests awaiting review" : "My requests"}</h2>{regularizations.map(item => <article className="staff-record-row" key={item._id}><div><strong>{personName(item.employee)} · {item.requestedStatus}</strong><span>{dateLabel(item.date)} · {item.reason}</span><small>{item.workLocation ? `Work location: ${item.workLocation} · ` : ""}{item.checkInTime ? `Check-in: ${item.checkInTime} · ` : ""}{item.checkOutTime ? `Check-out: ${item.checkOutTime}` : ""}</small></div><div className="staff-row-actions"><span className={`staff-status ${item.status === "approved" ? "success" : item.status === "rejected" ? "danger" : "pending"}`}>{item.status}</span>{isHR && item.employee?.role !== "teacher" && item.status === "pending" && <><button className="staff-small-button" onClick={() => runAction(() => axios.patch(`${API_BASE}/attendance-regularization/${item._id}/review`, { status: "approved", reviewNote: "Approved by HR" }, { headers }), "Attendance correction approved.")}>Approve</button><button className="staff-small-button danger" onClick={() => runAction(() => axios.patch(`${API_BASE}/attendance-regularization/${item._id}/review`, { status: "rejected", reviewNote: "Rejected by HR" }, { headers }), "Attendance correction rejected.")}>Reject</button></>}</div></article>)}{!regularizations.length && <Empty title="No regularization requests" detail="New requests will appear here."/>}</section></>;
  }

  function renderLeave() {
    return <><PageHeading title="Leave & Requests" subtitle={isHR ? "Review staff leave requests and submit your own request." : "Submit and track your leave requests."}/><section className="staff-panel"><h2>Submit a leave request</h2><form className="staff-form-grid" onSubmit={(e)=>{e.preventDefault();if(leaveForm.endDate<leaveForm.startDate){setError("End date must be on or after start date.");return;}runAction(async()=>{await axios.post(`${API_BASE}/leaves`,leaveForm,{headers});setLeaveForm({...leaveForm,reason:""});},"Leave request submitted.");}}><Field label="Leave type"><select value={leaveForm.leaveType} onChange={e=>setLeaveForm({...leaveForm,leaveType:e.target.value})}>{leaveTypes.map(t=><option key={t} value={t}>{t.replace(/\b\w/g,c=>c.toUpperCase())}</option>)}</select></Field><Field label="Start date"><input type="date" required value={leaveForm.startDate} onChange={e=>setLeaveForm({...leaveForm,startDate:e.target.value})}/></Field><Field label="End date"><input type="date" required value={leaveForm.endDate} onChange={e=>setLeaveForm({...leaveForm,endDate:e.target.value})}/></Field><Field label="Reason" wide><textarea rows={3} required maxLength={2000} value={leaveForm.reason} onChange={e=>setLeaveForm({...leaveForm,reason:e.target.value})}/></Field><button className="staff-primary-button" disabled={saving}><Plus size={16}/> Submit request</button></form></section><section className="staff-panel"><h2>{isHR ? "Staff leave requests" : "My leave history"}</h2>{leaves.map((leave)=><article className="staff-record-row" key={leave._id}><div><strong>{personName(leave.user)} · {leave.leaveType}</strong><span>{dateLabel(leave.startDate)} – {dateLabel(leave.endDate)}</span><p>{leave.reason}</p>{leave.reviewNote&&<small>Review: {leave.reviewNote}</small>}</div><div className="staff-row-actions"><span className={`staff-status ${leave.status === "approved" ? "success" : leave.status === "rejected" ? "danger" : "pending"}`}>{leave.status}</span>{isHR&&leave.user?.role !== "teacher"&&leave.status === "pending"&&<><button className="staff-small-button" onClick={()=>runAction(()=>axios.patch(`${API_BASE}/leaves/${leave._id}/review`,{status:"approved",reviewNote:"Approved by HR"},{headers}),"Leave approved.")}>Approve</button><button className="staff-small-button danger" onClick={()=>runAction(()=>axios.patch(`${API_BASE}/leaves/${leave._id}/review`,{status:"rejected",reviewNote:"Rejected by HR"},{headers}),"Leave rejected.")}>Reject</button></>}</div></article>)}{!leaves.length&&<Empty title="No leave requests" detail="Requests will appear here."/>}</section></>;
  }

  function renderDocumentsAndExpenses() {
    return <>
      <PageHeading title="Document Management" subtitle="Upload and review supporting staff documents."/>
      <section className="staff-panel">
        <h2>Upload a document</h2>
        <form className="staff-form-grid" onSubmit={createDocument}>
          <Field label="Document title"><input required value={documentForm.title} onChange={e=>setDocumentForm({...documentForm,title:e.target.value})}/></Field>
          <Field label="Category"><select value={documentForm.category} onChange={e=>setDocumentForm({...documentForm,category:e.target.value})}>{documentCategories.map(c=><option key={c} value={c}>{c.replaceAll("_"," ")}</option>)}</select></Field>
          <Field label="File (PDF, JPEG, PNG, TXT)" wide><input type="file" accept=".pdf,.jpg,.jpeg,.png,.txt" required onChange={e=>setDocumentForm({...documentForm,file:e.target.files?.[0]||null})}/></Field>
          <button className="staff-primary-button" disabled={saving}><FileCheck2 size={16}/> Submit document</button>
        </form>
        <div className="staff-list-section"><h3>Document records</h3>
          {documents.map(doc=><article className="staff-record-row" key={doc._id}>
            <div><strong>{doc.title}</strong><span>{doc.owner?.name || "Owner"} · {doc.category} · {doc.fileName}</span>{doc.reviewNote&&<small>{doc.reviewNote}</small>}</div>
            <div className="staff-row-actions">
              <a className="staff-small-button" href={`${API_BASE}/operations/documents/${doc._id}/download`} onClick={async (e)=>{e.preventDefault();try{const response=await axios.get(`${API_BASE}/operations/documents/${doc._id}/download`,{headers,responseType:"blob"});const url=URL.createObjectURL(response.data);const a=document.createElement("a");a.href=url;a.download=doc.fileName;a.click();URL.revokeObjectURL(url);}catch(err){setError(err.response?.data?.message||"Download failed.");}}}>Download</a>
              <span className={`staff-status ${doc.status === "verified" ? "success" : doc.status === "rejected" ? "danger" : "pending"}`}>{doc.status}</span>
              {doc.status === "pending"&&<button className="staff-small-button" onClick={()=>runAction(()=>axios.patch(`${API_BASE}/operations/documents/${doc._id}/verify`,{status:"verified",reviewNote:"Verified by authorized staff"},{headers}),"Document verified.")}>Verify</button>}
            </div>
          </article>)}
          {!documents.length&&<Empty title="No documents yet" detail="Uploaded documents will be reviewed here."/>}
        </div>
      </section>
    </>;
  }

  function renderCertificates() {
    return <><PageHeading title="Certificates" subtitle="Issue certificates and download existing records."/><section className="staff-panel"><h2>Issue certificate</h2><form className="staff-form-grid" onSubmit={(e)=>{e.preventDefault();runAction(()=>axios.post(`${API_BASE}/certificates`,certificateForm,{headers}),"Certificate issued.");}}><Field label="Student"><select required value={certificateForm.studentId} onChange={e=>setCertificateForm({...certificateForm,studentId:e.target.value})}><option value="">Select student</option>{students.map(s=><option value={s._id} key={s._id}>{s.user?.name || s.name || "Student"} · {s.admissionNumber || "No admission no."}</option>)}</select></Field><Field label="Type"><select value={certificateForm.certificateType} onChange={e=>setCertificateForm({...certificateForm,certificateType:e.target.value})}>{["achievement","completion","bonafide","conduct","participation","transfer","other"].map(c=><option key={c} value={c}>{c}</option>)}</select></Field><Field label="Title"><input required value={certificateForm.title} onChange={e=>setCertificateForm({...certificateForm,title:e.target.value})}/></Field><Field label="Issue date"><input type="date" required value={certificateForm.issueDate} onChange={e=>setCertificateForm({...certificateForm,issueDate:e.target.value})}/></Field><Field label="Description" wide><textarea rows={2} value={certificateForm.description} onChange={e=>setCertificateForm({...certificateForm,description:e.target.value})}/></Field><button className="staff-primary-button" disabled={saving}><Plus size={16}/> Issue certificate</button></form></section><section className="staff-panel"><h2>Existing certificates</h2>{certificates.map(cert=><article className="staff-record-row" key={cert._id}><div><strong>{cert.title}</strong><span>{cert.studentName || cert.student?.user?.name || "Student"} · {cert.certificateNumber} · {dateLabel(cert.issueDate)}</span></div><a className="staff-small-button" href={`${API_BASE}/certificates/${cert._id}/download`} onClick={async(e)=>{e.preventDefault();try{const response=await axios.get(`${API_BASE}/certificates/${cert._id}/download`,{headers,responseType:"blob"});const url=URL.createObjectURL(response.data);const a=document.createElement("a");a.href=url;a.download=`${cert.certificateNumber||"certificate"}.pdf`;a.click();URL.revokeObjectURL(url);}catch(err){setError(err.response?.data?.message||"Download failed.");}}}>Download PDF</a></article>)}{!certificates.length&&<Empty title="No certificates issued" detail="Issue a certificate using the form above."/>}</section></>;
  }


  function renderNotices() {
    return <><PageHeading title="Notices & Email" subtitle="Publish notices to selected audiences and attempt email notifications."/><section className="staff-panel"><form className="staff-form-grid" onSubmit={createNotice}><Field label="Notice title"><input required value={noticeForm.title} onChange={e=>setNoticeForm({...noticeForm,title:e.target.value})}/></Field><Field label="Audience"><select value={noticeForm.audience} onChange={e=>setNoticeForm({...noticeForm,audience:e.target.value})}>{["all","student","parent","teacher","hr","clerk","principal","admin"].map(a=><option key={a}>{a}</option>)}</select></Field><Field label="Priority"><select value={noticeForm.priority} onChange={e=>setNoticeForm({...noticeForm,priority:e.target.value})}><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select></Field><Field label="Status"><select value={noticeForm.status} onChange={e=>setNoticeForm({...noticeForm,status:e.target.value})}><option value="published">Publish now</option><option value="draft">Save draft</option></select></Field><Field label="Message" wide><textarea rows={4} required value={noticeForm.body} onChange={e=>setNoticeForm({...noticeForm,body:e.target.value})}/></Field><button className="staff-primary-button" disabled={saving}><Megaphone size={16}/> Save and publish</button></form></section><section className="staff-panel"><h2>Recent notices</h2>{notices.map(item=><article className="staff-record-row" key={item._id}><div><strong>{item.title}</strong><span>{item.audience?.join(", ")} · {dateLabel(item.publishedAt)} · {item.priority}</span><p>{item.body}</p></div><span className={`staff-status ${item.status === "published" ? "success" : "pending"}`}>{item.status}</span></article>)}{!notices.length&&<Empty title="No notices yet" detail="Published notices will appear here."/>}</section></>;
  }

  let content;
  if (activeTab === "Overview") content = renderOverview();
  else if (activeTab === "My Profile") content = renderMyProfile();
  else if (activeTab === "My Attendance") content = renderMyAttendance();
  else if (activeTab === "Employee Directory") content = renderDirectory([...teachers,...people], "Employee & Teacher Directory");
  else if (activeTab === "Student List") content = renderDirectory(students, "Student List");
  else if (activeTab === "Teacher List") content = renderDirectory(teachers, "Teacher List");
  else if (activeTab === "Recruitment") content = renderRecruitment();
  else if (activeTab === "Payroll") content = renderPayroll();
  else if (activeTab === "Staff Attendance") content = renderStaffAttendance();
  else if (activeTab === "Leave & Requests") content = renderLeave();
  else if (activeTab === "Attendance Regularization") content = renderRegularization();
  else if (activeTab === "Document Management") content = renderDocumentsAndExpenses();
  else if (activeTab === "Program Expense Approvals" && isHR) content = <ProgramExpenses token={token} role="hr" />;
  else if (activeTab === "Fee Collection") content = <FeeManagement token={token} role={role} reloadKey={reload}/>;
  else if (activeTab === "Certificates") content = renderCertificates();
  else if (activeTab === "Document Verification") content = <><PageHeading title="Document Verification" subtitle="Review submitted student and staff documents."/><section className="staff-panel">{documents.map(doc=><article className="staff-record-row" key={doc._id}><div><strong>{doc.title}</strong><span>{doc.owner?.name || "Owner"} · {doc.category} · {doc.fileName}</span></div><div className="staff-row-actions"><a className="staff-small-button" href={`${API_BASE}/operations/documents/${doc._id}/download`} onClick={async(e)=>{e.preventDefault();try{const r=await axios.get(`${API_BASE}/operations/documents/${doc._id}/download`,{headers,responseType:"blob"});const u=URL.createObjectURL(r.data);const a=document.createElement("a");a.href=u;a.download=doc.fileName;a.click();URL.revokeObjectURL(u);}catch(err){setError(err.response?.data?.message||"Download failed.");}}}>Download</a><span className={`staff-status ${doc.status === "verified" ? "success" : doc.status === "rejected" ? "danger" : "pending"}`}>{doc.status}</span>{doc.status === "pending"&&<><button className="staff-small-button" onClick={()=>runAction(()=>axios.patch(`${API_BASE}/operations/documents/${doc._id}/verify`,{status:"verified",reviewNote:"Verified by office"},{headers}),"Document verified.")}>Verify</button><button className="staff-small-button danger" onClick={()=>runAction(()=>axios.patch(`${API_BASE}/operations/documents/${doc._id}/verify`,{status:"rejected",reviewNote:"Document requires correction"},{headers}),"Document rejected.")}>Reject</button></>}</div></article>)}{!documents.length&&<Empty title="No documents to verify" detail="Submitted documents will be listed here."/>}</section></>;
  else if (activeTab === "Class Management") content = <ClassManagementWorkspace token={token} role={role} />;
  else if (activeTab === "Subject Management" && !isHR) content = renderSubjectManagement();
  else if (activeTab === "Timetable Management") content = <TimetableManager token={token} role={role} />;
  else if (activeTab === "Program Expenses") content = <ProgramExpenses token={token} role={role} />;
  else if (activeTab === "Notices & Email") content = renderNotices();
 
  else content = renderOverview();

  const appShellNav = navigation.map(([label, icon]) => ({ label, icon }));

  return (
    <AppShell
      navigation={appShellNav}
      activeTab={activeTab}
      setActiveTab={(label) => {
        setActiveTab(label);
        setQuery("");
        setError("");
        setNotice("");
      }}
      user={{ name: isHR ? "HR Manager" : "Clerk" }}
      role={isHR ? "HR" : "Clerk"}
      onLogout={onLogout}
      onRefresh={() => setReload(n => n + 1)}
      notices={notices}
      portalName={isHR ? "HR Workspace" : "Office Workspace"}
    >
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <div className="staff-content" id="main-content" tabIndex={-1}>
        {error && <div className="staff-alert error" role="alert"><AlertCircle size={18}/><span>{error}</span><button type="button" onClick={()=>setError("")} aria-label="Dismiss"><X size={15}/></button></div>}
        {notice && <div className="staff-alert success" role="status"><CheckCircle2 size={18}/><span>{notice}</span><button type="button" onClick={()=>setNotice("")} aria-label="Dismiss"><X size={15}/></button></div>}
        {loading && activeTab!=="Overview"?<div className="staff-panel"><div className="staff-loading"><RefreshCw size={19}/> Loading {activeTab.toLowerCase()}…</div></div>:content}
      </div>
    </AppShell>
  );
}

function PageHeading({ title, subtitle }) { return <div className="staff-page-heading"><div><p className="staff-eyebrow">SCHOOL OPERATIONS</p><h1>{title}</h1><p>{subtitle}</p></div></div>; }
function Field({label,children,wide=false}) { return <label className={`staff-field ${wide?"wide":""}`}><span>{label}</span>{children}</label>; }
function Empty({title,detail}) { return <div className="staff-empty"><div className="staff-empty-icon"><ClipboardList size={24}/></div><strong>{title}</strong><p>{detail}</p></div>; }
function DataList({items,titleKey,metaKey,statusKey,empty}) { return items.length ? items.map(item=><article className="staff-record-row" key={item._id}><div><strong>{item[titleKey]}</strong><span>{item[metaKey]}</span></div><span className="staff-status">{item[statusKey]}</span></article>) : <Empty title={empty} detail="Records will appear here once created."/>; }
