import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Users, RefreshCw, LogOut, CalendarDays, BookOpen, ClipboardList,
  CreditCard, Award, Bell, AlertCircle, ChartNoAxesCombined,
  CheckCircle2, Wallet, ArrowUpRight
} from "lucide-react";
import "./ParentDashboard.css";
import MyProfile from "../components/MyProfile";
import StudyMaterialResource from "../components/StudyMaterialResource";
import { DonutCard } from "../components/ui/DonutCard";
import { BarChartCard } from "../components/ui/BarChartCard";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const navigation = [
  { label: "Overview", icon: ChartNoAxesCombined },
  { label: "Academic Progress", icon: BookOpen },
  { label: "Fees & Payments", icon: CreditCard },
  { label: "Timetable", icon: CalendarDays },
  { label: "Assignments", icon: ClipboardList },
  { label: "Study Materials", icon: BookOpen },
  { label: "Notices", icon: Bell },
  { label: "My Profile", icon: Users },
];
function money(value) { return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value || 0)); }
function dateLabel(value) { if (!value) return "—"; const d = new Date(value); return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
function initials(name = "Parent") { return name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "P"; }

export default function ParentDashboard({ token, onLogout }) {
  const [dashboard, setDashboard] = useState({ children: [], notices: [] });
  const [selectedChildId, setSelectedChildId] = useState("");
  const [activeTab, setActiveTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [payingFeeId, setPayingFeeId] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    setLoading(true); setError("");
    try {
      const response = await axios.get(`${API_BASE}/parent/dashboard`, { headers: { Authorization: `Bearer ${token}` } });
      const next = { children: response.data?.children || [], notices: response.data?.notices || [] };
      setDashboard(next);
      setSelectedChildId((current) => next.children.some((child) => child._id === current) ? current : (next.children[0]?._id || ""));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load your family dashboard.");
    } finally { setLoading(false); }
  }, [token]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);
  const child = dashboard.children.find((item) => String(item._id) === String(selectedChildId)) || dashboard.children[0] || null;

  async function payOnline(fee) {
    setPayingFeeId(fee._id); setError(""); setNotice("");
    try {
      const scriptLoaded = await new Promise((resolve, reject) => {
        if (window.Razorpay) return resolve(true);
        const script = document.createElement("script");
        script.src = "https://checkout.razorpay.com/v1/checkout.js";
        script.onload = () => resolve(true);
        script.onerror = () => reject(new Error("Could not load the payment gateway."));
        document.body.appendChild(script);
      });
      if (!scriptLoaded) throw new Error("Could not load the payment gateway.");
      const result = await axios.post(`${API_BASE}/fees/${fee._id}/online-order`, {}, { headers: { Authorization: `Bearer ${token}` } });
      const { order, keyId } = result.data;
      await new Promise((resolve, reject) => {
        const checkout = new window.Razorpay({
          key: keyId, amount: order.amount, currency: order.currency || "INR",
          name: "School Management System", description: fee.title, order_id: order.id,
          handler: async (gatewayResponse) => {
            try {
              await axios.post(`${API_BASE}/fees/online-payment/verify`, { feeId: fee._id, ...gatewayResponse }, { headers: { Authorization: `Bearer ${token}` } });
              setNotice("Payment verified successfully. Your fee records have been updated.");
              await loadDashboard();
              resolve(true);
            } catch (verifyError) { reject(new Error(verifyError.response?.data?.message || "Payment verification failed.")); }
          },
          modal: { ondismiss: () => resolve(false) },
          theme: { color: "#6485f5" },
        });
        checkout.on("payment.failed", (response) => reject(new Error(response.error?.description || "Payment failed.")));
        checkout.open();
      });
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || "Could not start online payment.");
    } finally { setPayingFeeId(""); }
  }

  function renderOverview() {
    if (!child) return <Empty title="No child linked yet" description="Your parent account is active, but no student profile is linked to it. Contact the school office to link your account using your parent email." />;
    const attData = [
      { name: "Present", value: child.attendance?.present || 0 },
      { name: "Absent", value: child.attendance?.absent || 0 },
      { name: "Late", value: child.attendance?.late || 0 },
    ].filter(x => x.value > 0);
    const marksData = (child.results || []).map(r => ({
      name: r.examId?.subjectId?.name || r.examId?.title || "Exam",
      value: Number(r.marksObtained || 0)
    }));
    return <>
      <div className="parent-stats-grid">
        <Stat icon={CalendarDays} label="Attendance" value={`${child.attendance?.percentage ?? 0}%`} meta={`${child.attendance?.present ?? 0} present records`} />
        <Stat icon={BookOpen} label="Published results" value={child.results?.length || 0} meta="Available exam results" />
        <Stat icon={Wallet} label="Outstanding fees" value={money(child.feeSummary?.balance)} meta="Current fee balance" />
        <Stat icon={ClipboardList} label="Assignments" value={child.assignments?.filter((a) => a.submissionStatus === "pending").length || 0} meta="Awaiting submission" />
      </div>
      <div className="parent-overview-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 20 }}>
        <DonutCard title="Child Attendance Breakdown" data={attData} height={220} />
        <BarChartCard title="Subject Marks" data={marksData} height={220} />
      </div>
      <div className="parent-overview-grid" style={{ marginTop: 20 }}>
        <section className="parent-panel"><PanelHeading title="Recent academic results" icon={Award} action={() => setActiveTab("Academic Progress")} />
          {child.results?.length ? child.results.slice(0, 4).map((result) => <div className="parent-list-row" key={result._id}><div><strong>{result.examId?.title || "Examination"}</strong><span>{result.examId?.subjectId?.name || "Subject"} · {dateLabel(result.examId?.examDate)}</span></div><b>{result.marksObtained}/{result.examId?.totalMarks ?? "—"}</b></div>) : <Empty title="No results published" description="Published results will appear here." />}
        </section>
        <section className="parent-panel"><PanelHeading title="Fee summary" icon={CreditCard} action={() => setActiveTab("Fees & Payments")} />
          {child.fees?.length ? child.fees.slice(0, 4).map((fee) => <div className="parent-list-row" key={fee._id}><div><strong>{fee.title}</strong><span>Due {dateLabel(fee.dueDate)} · {fee.status}</span></div><b>{money(Math.max(0, Number(fee.amount || 0) - Number(fee.paidAmount || 0)))}</b></div>) : <Empty title="No fee records" description="Fee assignments will appear here." />}
        </section>
      </div>
    </>;
  }

  function renderProgress() {
    if (!child) return <Empty title="No linked student" description="Contact the school office to connect your parent account with a student profile." />;
    return <section className="parent-panel"><PanelHeading title={`${child.name} — Academic progress`} icon={ChartNoAxesCombined} />
      <div className="parent-profile-details"><div><span>Admission number</span><strong>{child.admissionNumber || "—"}</strong></div><div><span>Class / Section</span><strong>{child.className || "—"} / {child.section || "—"}</strong></div><div><span>Academic year</span><strong>{child.academicYear || "—"}</strong></div><div><span>Attendance rate</span><strong>{child.attendance?.percentage ?? 0}%</strong></div></div>
      <div className="parent-results-table-wrap"><table className="parent-results-table"><thead><tr><th>Examination</th><th>Subject</th><th>Date</th><th>Score</th><th>Performance</th></tr></thead><tbody>{(child.results || []).map((result) => { const total = Number(result.examId?.totalMarks || 0); const score = Number(result.marksObtained || 0); const percent = total ? Math.round(score / total * 100) : 0; return <tr key={result._id}><td>{result.examId?.title || "Examination"}</td><td>{result.examId?.subjectId?.name || "—"}</td><td>{dateLabel(result.examId?.examDate)}</td><td>{score}/{total || "—"}</td><td><span className={`parent-grade ${percent >= 80 ? "high" : percent >= 50 ? "mid" : "low"}`}>{percent}%</span></td></tr>; })}</tbody></table>{!child.results?.length && <Empty title="No published results" description="Results will appear after they are published by the school." />}</div>
    </section>;
  }

  function renderFees() {
    if (!child) return <Empty title="No linked student" description="Link a student to view fees." />;
    return <section className="parent-panel"><PanelHeading title="Fees and payments" icon={CreditCard} />
      <div className="parent-fee-summary"><div><span>Total assigned</span><strong>{money(child.feeSummary?.totalFees)}</strong></div><div><span>Paid</span><strong>{money(child.feeSummary?.totalPaid)}</strong></div><div><span>Balance</span><strong>{money(child.feeSummary?.balance)}</strong></div></div>
      <div className="parent-fee-list">{(child.fees || []).map((fee) => { const balance = Math.max(0, Number(fee.amount || 0) - Number(fee.paidAmount || 0)); return <article className="parent-fee-card" key={fee._id}><div className="parent-fee-top"><div><span className="parent-fee-category">{fee.category || "Fee"}</span><h3>{fee.title}</h3><p>Academic year {fee.academicYear || "—"} · Due {dateLabel(fee.dueDate)}</p></div><strong className={`parent-fee-status status-${fee.status}`}>{fee.status}</strong></div><div className="parent-fee-values"><div><span>Total</span><b>{money(fee.amount)}</b></div><div><span>Paid</span><b>{money(fee.paidAmount)}</b></div><div><span>Balance</span><b>{money(balance)}</b></div></div><div className="parent-fee-actions"><button type="button" className="parent-secondary-button" onClick={async () => { try { const response = await axios.get(`${API_BASE}/fees/${fee._id}/invoice`, { headers: { Authorization: `Bearer ${token}` }, responseType: "blob" }); const url = URL.createObjectURL(response.data); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${fee.invoiceNumber || "fee-invoice"}.pdf`; anchor.click(); URL.revokeObjectURL(url); } catch (e) { setError(e.response?.data?.message || "Unable to download fee invoice."); } }}>Download invoice</button>{balance > 0 && fee.status !== "cancelled" && <button type="button" className="parent-primary-button" disabled={payingFeeId === fee._id} onClick={() => payOnline(fee)}><CreditCard size={16}/>{payingFeeId === fee._id ? "Starting payment…" : "Pay online"}</button>}</div></article>; })}{!child.fees?.length && <Empty title="No fee records" description="The school has not assigned fees to this student yet." />}</div>
    </section>;
  }

  function renderTimetable() {
    if (!child) return <Empty title="No linked student" description="Link a student to view the timetable." />;
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return <section className="parent-panel"><PanelHeading title="Class timetable" icon={CalendarDays} /><button type="button" onClick={()=>{const rows=(child.timetable||[]).map(item=>`<tr><td>${item.dayOfWeek}</td><td>${item.startTime}–${item.endTime}</td><td>${item.subjectId?.name||"Class"}</td><td>${item.room||"—"}</td></tr>`).join("");const w=window.open("","_blank","width=900,height=700");if(!w)return;w.document.write(`<html><head><title>Class Timetable</title><style>body{font-family:Arial;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #aaa;padding:9px;text-align:left}</style></head><body><h1>${child.name} · ${child.className} ${child.section}</h1><table><tr><th>Day</th><th>Time</th><th>Subject</th><th>Room</th></tr>${rows}</table></body></html>`);w.document.close();w.print();}}>Download / Print PDF</button><div className="parent-timetable-grid">{days.map((day) => { const lessons = (child.timetable || []).filter((item) => item.dayOfWeek === day); return <div className="parent-timetable-day" key={day}><h3>{day}</h3>{lessons.length ? lessons.map((item) => <div className="parent-period" key={item._id}><strong>{item.subjectId?.name || "Class"}</strong><span>{item.startTime}–{item.endTime}</span><small>{item.room || "Room TBD"}</small></div>) : <span className="parent-no-periods">No scheduled periods</span>}</div>; })}</div></section>;
  }

  function renderAssignments() {
    if (!child) return <Empty title="No linked student" description="Link a student to view assignments." />;
    return <section className="parent-panel"><PanelHeading title="Assignments and deadlines" icon={ClipboardList} /><div className="parent-assignment-list">{(child.assignments || []).map((item) => <article className="parent-assignment-card" key={item._id}><div><strong>{item.title}</strong><p>{item.subjectId?.name || "General"} · Due {dateLabel(item.dueDate)}</p><span>{item.submissionStatus === "pending" ? "Not submitted" : item.submissionStatus}</span></div><ArrowUpRight size={18}/></article>)}{!child.assignments?.length && <Empty title="No assignments" description="Published class assignments will appear here." />}</div></section>;
  }

  function renderStudyMaterials() {
    if (!child) return <Empty title="No linked student" description="Link a student to view study materials." />;
    const materials = child.studyMaterials || [];
    return (
      <section className="parent-panel">
        <PanelHeading title={`${child.name} — Study materials`} icon={BookOpen} />
        {materials.length ? (
          <div className="parent-material-list">
            {materials.map((material) => (
              <article className="parent-material-card" key={material._id}>
                <div className="parent-material-info">
                  <strong>{material.title}</strong>
                  <span>
                    {material.subjectId?.name || "Study material"}
                    {" · "}
                    {dateLabel(material.createdAt)}
                    {material.uploadedBy?.name
                      ? ` · Shared by ${material.uploadedBy.name}`
                      : ""}
                  </span>
                  {material.description && <p>{material.description}</p>}
                  {material.fileName && <small>{material.fileName}</small>}
                </div>
                <StudyMaterialResource
                  material={material}
                  token={token}
                  className="parent-secondary-button"
                  onError={setError}
                />
              </article>
            ))}
          </div>
        ) : (
          <Empty
            title="No study materials yet"
            description="Published class resources will appear here."
          />
        )}
      </section>
    );
  }

  function renderNotices() { return <section className="parent-panel"><PanelHeading title="School notices" icon={Bell}/>{dashboard.notices.length ? dashboard.notices.map((item) => <article className="parent-notice-card" key={item._id}><div><span className={`notice-priority priority-${item.priority}`}>{item.priority}</span><h3>{item.title}</h3><p>{item.body}</p></div><small>{dateLabel(item.publishedAt)} · {item.createdBy?.name || "School administration"}</small></article>) : <Empty title="No notices yet" description="School announcements will appear here."/>}</section>; }

  const currentName = "Parent";
  return (
    <div className="parent-portal">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <aside className="parent-sidebar">
        <div className="parent-brand"><div className="parent-brand-icon"><Users size={23}/></div><div><strong>School Management</strong><span>Parent Portal</span></div></div>
        <p className="parent-sidebar-label">FAMILY WORKSPACE</p>
        <nav className="parent-nav">{navigation.map(({label, icon: Icon}) => <button type="button" key={label} className={activeTab === label ? "active" : ""} onClick={() => setActiveTab(label)}><Icon size={18}/><span>{label}</span></button>)}</nav>
        <div className="parent-sidebar-bottom"><div className="parent-user"><span>{initials(currentName)}</span><div><strong>{currentName}</strong><small>Parent account</small></div></div><button type="button" className="parent-logout" onClick={onLogout}><LogOut size={17}/> Sign out</button></div>
      </aside>
      <main className="parent-workspace" id="main-content" tabIndex={-1}>
        <header className="parent-topbar"><div><span>Parent Portal / </span><strong>{activeTab}</strong></div><div className="parent-topbar-actions"><button type="button" onClick={loadDashboard} disabled={loading}><RefreshCw size={16}/> Refresh</button><button type="button" className="mobile-signout" onClick={onLogout}><LogOut size={16}/> Sign out</button></div></header>
        <section className="parent-main-content">
          <header className="parent-page-heading"><div><p className="parent-eyebrow">FAMILY AND ACADEMICS</p><h1>{activeTab === "Overview" ? "Welcome to your family dashboard" : activeTab}</h1><p>Monitor your child's learning progress, school updates, and fee information.</p></div>{dashboard.children.length > 0 && <label className="parent-child-select">Student <select value={child?._id || ""} onChange={(event) => setSelectedChildId(event.target.value)}>{dashboard.children.map((item) => <option value={item._id} key={item._id}>{item.name} · {item.className} {item.section}</option>)}</select></label>}</header>
          {error && <div className="parent-alert error"><AlertCircle size={17}/>{error}</div>}
          {notice && <div className="parent-alert success"><CheckCircle2 size={17}/>{notice}</div>}
          {loading && dashboard.children.length === 0 ? <div className="parent-loading"><RefreshCw size={21}/>Loading family records…</div> : activeTab === "Overview" ? renderOverview() : activeTab === "Academic Progress" ? renderProgress() : activeTab === "Fees & Payments" ? renderFees() : activeTab === "Timetable" ? renderTimetable() : activeTab === "Assignments" ? renderAssignments() : activeTab === "Study Materials" ? renderStudyMaterials() : activeTab === "My Profile" ? <section className="parent-panel"><MyProfile token={token}/></section> : renderNotices()}
        </section>
      </main>
    </div>
  );
}

function Stat({ icon: Icon, label, value, meta }) { return <article className="parent-stat"><span><Icon size={19}/></span><p>{label}</p><strong>{value}</strong><small>{meta}</small></article>; }
function PanelHeading({ title, icon: Icon, action }) { return <div className="parent-panel-heading"><h2><Icon size={20}/>{title}</h2>{action && <button type="button" onClick={action}>View all <ArrowUpRight size={15}/></button>}</div>; }
function Empty({ title, description }) { return <div className="parent-empty"><Users size={26}/><strong>{title}</strong><p>{description}</p></div>; }
