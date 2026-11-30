import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Activity,
  AlertCircle,
  Award,
  BellRing,
  BookOpen,
  CheckCircle2,
  Clock3,
  CreditCard,
  FileText,
  GraduationCap,
  History,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import "./AdminSystemPanel.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const auth = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));
}

function safeCount(data, key) {
  return Number(data?.count ?? data?.[key]?.length ?? 0);
}

function StateMessage({ error, children }) {
  return error ? (
    <div className="admin-system-alert" role="alert"><AlertCircle size={17} />{error}</div>
  ) : children;
}

function Overview({ token, onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    const endpoints = [
      ["students", `${API_BASE}/operations/people?role=student`, "people"],
      ["teachers", `${API_BASE}/operations/people?role=teacher`, "people"],
      ["staff", `${API_BASE}/operations/people?role=hr`, "people"],
      ["parents", `${API_BASE}/operations/people?role=parent`, "people"],
      ["classes", `${API_BASE}/classes`, "classes"],
      ["exams", `${API_BASE}/exams`, "exams"],
      ["fees", `${API_BASE}/fees`, "fees"],
      ["certificates", `${API_BASE}/certificates`, "certificates"],
      ["leaves", `${API_BASE}/leaves?status=pending`, "leaves"],
    ];

    try {
      const settled = await Promise.allSettled(endpoints.map(([, url]) => axios.get(url, auth(token))));
      const result = {};
      let failed = 0;
      settled.forEach((item, index) => {
        const [key, , listKey] = endpoints[index];
        if (item.status === "fulfilled") result[key] = item.value.data || {};
        else { failed += 1; result[key] = {}; }
        result[`${key}Count`] = safeCount(result[key], listKey);
      });
      const fees = result.fees?.fees || [];
      result.outstanding = fees.reduce((sum, fee) => sum + Math.max(0, Number(fee.amount || 0) - Number(fee.paidAmount || 0)), 0);
      result.failedRequests = failed;
      setData(result);
      if (failed === endpoints.length) setError("Unable to load overview statistics. Check API connectivity and your account permissions.");
    } catch {
      setError("Unable to load the system overview.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { loadOverview(); }, [loadOverview]);

  const metrics = data ? [
    { label: "Students", value: data.studentsCount, icon: GraduationCap, color: "blue" },
    { label: "Teachers", value: data.teachersCount, icon: Users, color: "violet" },
    { label: "HR accounts", value: data.staffCount, icon: ShieldCheck, color: "blue" },
    { label: "Parent accounts", value: data.parentsCount, icon: Users, color: "amber" },
    { label: "Classes", value: data.classesCount, icon: BookOpen, color: "blue" },
    { label: "Examinations", value: data.examsCount, icon: FileText, color: "violet" },
    { label: "Certificates", value: data.certificatesCount, icon: Award, color: "blue" },
    { label: "Pending leave", value: data.leavesCount, icon: Clock3, color: "amber" },
  ] : [];

  return (
    <div className="admin-system-panel">
      <header className="admin-system-heading">
        <div><p className="admin-system-eyebrow">SYSTEM OVERVIEW</p><h1>Administration Overview</h1><p>Monitor school records, activity and operational workload from one place.</p></div>
        <button type="button" className="admin-system-secondary" onClick={loadOverview} disabled={loading}><RefreshCw size={16}/>{loading ? "Refreshing…" : "Refresh"}</button>
      </header>
      <StateMessage error={error}>
        {data?.failedRequests > 0 && <div className="admin-system-alert"><AlertCircle size={17}/>{data.failedRequests} data source(s) did not respond. Some totals may be incomplete.</div>}
      </StateMessage>
      {loading && !data ? <div className="admin-system-loading"><span className="admin-system-spinner"/>Loading system statistics…</div> : (
        <>
          <div className="admin-system-stat-grid">
            {metrics.map(({ label, value, icon: Icon, color }) => <article className="admin-system-stat-card" key={label}><span className={`admin-system-stat-icon ${color}`}><Icon size={20}/></span><span className="admin-system-stat-label">{label}</span><strong>{value ?? 0}</strong></article>)}
            <article className="admin-system-stat-card"><span className="admin-system-stat-icon green"><Wallet size={20}/></span><span className="admin-system-stat-label">Outstanding fees</span><strong>{formatMoney(data?.outstanding)}</strong></article>
          </div>
          <div className="admin-system-lower-grid">
            <section className="admin-system-card"><div className="admin-system-card-heading"><div><h2>Administration shortcuts</h2><p>Open frequently used areas.</p></div><Activity size={20}/></div><div className="admin-system-shortcuts">
              <button type="button" onClick={() => onNavigate("students")}><Users size={18}/><span><strong>Student management</strong><small>Records and class assignments</small></span></button>
              <button type="button" onClick={() => onNavigate("teachers")}><GraduationCap size={18}/><span><strong>Teacher accounts</strong><small>Manage academic staff</small></span></button>
              <button type="button" onClick={() => onNavigate("fees")}><CreditCard size={18}/><span><strong>Fees & payments</strong><small>Collections and outstanding balances</small></span></button>
              <button type="button" onClick={() => onNavigate("certificates")}><Award size={18}/><span><strong>Certificates</strong><small>Issue, download and revoke records</small></span></button>
              <button type="button" onClick={() => onNavigate("leaves")}><Clock3 size={18}/><span><strong>Leave regulation</strong><small>Review pending requests</small></span></button>
              <button type="button" onClick={() => onNavigate("auditLogs")}><History size={18}/><span><strong>Audit logs</strong><small>Review sensitive changes</small></span></button>
            </div></section>
            <section className="admin-system-card"><div className="admin-system-card-heading"><div><h2>Financial snapshot</h2><p>Summary from current fee records.</p></div><Wallet size={20}/></div><div className="admin-system-money-summary"><div><span>Assigned fees</span><strong>{formatMoney(data?.fees?.summary?.totalFees)}</strong></div><div><span>Collected</span><strong>{formatMoney(data?.fees?.summary?.totalPaid)}</strong></div><div><span>Outstanding</span><strong>{formatMoney(data?.fees?.summary?.totalBalance ?? data?.outstanding)}</strong></div></div><button type="button" className="admin-system-link" onClick={() => onNavigate("fees")}>Open fee management <span>→</span></button></section>
          </div>
        </>
      )}
    </div>
  );
}

function AuditLogs({ token }) {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");

  const loadLogs = useCallback(async () => {
    setLoading(true); setError("");
    const query = new URLSearchParams({ limit: "100" });
    if (role !== "all") query.set("role", role);
    if (status !== "all") query.set("status", status);
    try {
      const response = await axios.get(`${API_BASE}/audit-logs?${query.toString()}`, auth(token));
      setLogs(response.data?.logs || []); setTotal(response.data?.total || 0);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load audit logs."); setLogs([]);
    } finally { setLoading(false); }
  }, [token, role, status]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  return <div className="admin-system-panel"><header className="admin-system-heading"><div><p className="admin-system-eyebrow">SECURITY & ACCOUNTABILITY</p><h1>Audit Logs</h1><p>Review system-changing requests. Request bodies and secrets are not stored in audit records.</p></div><button type="button" className="admin-system-secondary" onClick={loadLogs} disabled={loading}><RefreshCw size={16}/>{loading ? "Refreshing…" : "Refresh"}</button></header>
    {error && <div className="admin-system-alert"><AlertCircle size={17}/>{error}</div>}
    <section className="admin-system-card"><div className="admin-system-filter-row"><div><strong>{total.toLocaleString("en-IN")} total events</strong><small>Showing up to 100 latest matching events</small></div><div className="admin-system-filters"><label>Role<select value={role} onChange={(e) => setRole(e.target.value)}><option value="all">All roles</option>{["admin","principal","hr","clerk","teacher","student","parent"].map((r)=><option value={r} key={r}>{r}</option>)}</select></label><label>Result<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All results</option><option value="successful">Success</option><option value="failed">Failed</option></select></label></div></div>
      {loading ? <div className="admin-system-loading"><span className="admin-system-spinner"/>Loading audit events…</div> : logs.length === 0 ? <div className="admin-system-empty"><History size={28}/><strong>No audit events found</strong><p>Successful and failed changes will appear here as operations are performed.</p></div> : <div className="admin-system-table-wrap"><table className="admin-system-table"><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Endpoint</th><th>Status</th></tr></thead><tbody>{logs.map((log)=><tr key={log._id}><td>{formatDate(log.createdAt)}</td><td><strong>{log.actor?.name || "Unavailable user"}</strong><small>{log.actor?.email || log.actorRole || "unknown"}</small></td><td><span className="admin-system-method">{log.method}</span></td><td className="admin-system-path">{log.path}</td><td><span className={`admin-system-status ${log.statusCode >= 400 ? "failed" : "success"}`}>{log.statusCode}</span></td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}

function Notices({ token }) {
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ title: "", body: "", audience: "all", priority: "normal", status: "published" });

  const loadNotices = useCallback(async () => {
    setLoading(true); setError("");
    try { const response = await axios.get(`${API_BASE}/operations/notices?status=published`, auth(token)); setNotices(response.data?.notices || []); }
    catch (requestError) { setError(requestError.response?.data?.message || "Unable to load notices."); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { loadNotices(); }, [loadNotices]);

  async function submitNotice(event) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const response = await axios.post(`${API_BASE}/operations/notices`, { ...form, audience: [form.audience] }, auth(token));
      const email = response.data?.emailNotifications;
      const baseMessage = response.data?.message || "Notice saved.";
      const emailSummary = email ? ` Email attempts: ${email.sent} sent, ${email.failed} failed.` : "";
      setMessage(`${baseMessage}${emailSummary}`);
      setForm((current) => ({ ...current, title: "", body: "" }));
      await loadNotices();
    } catch (requestError) { setError(requestError.response?.data?.message || "Unable to publish the notice."); }
    finally { setSaving(false); }
  }

  return <div className="admin-system-panel"><header className="admin-system-heading"><div><p className="admin-system-eyebrow">SCHOOL COMMUNICATION</p><h1>Notices & Email</h1><p>Publish announcements for selected roles and trigger email notifications.</p></div><button type="button" className="admin-system-secondary" onClick={loadNotices} disabled={loading}><RefreshCw size={16}/>{loading ? "Refreshing…" : "Refresh"}</button></header>
    {error && <div className="admin-system-alert"><AlertCircle size={17}/>{error}</div>}{message && <div className="admin-system-success"><CheckCircle2 size={17}/>{message}</div>}
    <div className="admin-system-lower-grid"><section className="admin-system-card"><div className="admin-system-card-heading"><div><h2>Create a notice</h2><p>Published notices are saved and email attempts are counted.</p></div><BellRing size={20}/></div><form className="admin-system-form" onSubmit={submitNotice}><label>Notice title<input maxLength={180} required value={form.title} onChange={(e)=>setForm({...form,title:e.target.value})} placeholder="e.g. Parent-teacher meeting"/></label><label>Message<textarea rows={5} maxLength={10000} required value={form.body} onChange={(e)=>setForm({...form,body:e.target.value})} placeholder="Write the announcement…"/></label><div className="admin-system-form-grid"><label>Audience<select value={form.audience} onChange={(e)=>setForm({...form,audience:e.target.value})}><option value="all">Everyone</option><option value="student">Students</option><option value="parent">Parents</option><option value="teacher">Teachers</option><option value="hr">HR</option><option value="clerk">Clerks</option><option value="principal">Principal</option></select></label><label>Priority<select value={form.priority} onChange={(e)=>setForm({...form,priority:e.target.value})}><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select></label></div><label>Publication<select value={form.status} onChange={(e)=>setForm({...form,status:e.target.value})}><option value="published">Publish now and attempt email</option><option value="draft">Save as draft</option></select></label><button className="admin-system-primary" type="submit" disabled={saving}><Send size={16}/>{saving ? "Saving…" : form.status === "draft" ? "Save draft" : "Publish notice"}</button></form></section>
      <section className="admin-system-card"><div className="admin-system-card-heading"><div><h2>Recent published notices</h2><p>Most recent announcements.</p></div><BellRing size={20}/></div>{loading ? <div className="admin-system-loading"><span className="admin-system-spinner"/>Loading notices…</div> : notices.length ? <div className="admin-system-notice-list">{notices.slice(0,20).map((item)=><article key={item._id}><div><span className={`admin-system-priority ${item.priority}`}>{item.priority || "normal"}</span><span className="admin-system-notice-date">{formatDate(item.publishedAt || item.createdAt)}</span></div><h3>{item.title}</h3><p>{item.body}</p><small>Audience: {(item.audience || []).join(", ") || "all"}</small></article>)}</div> : <div className="admin-system-empty"><BellRing size={28}/><strong>No notices yet</strong><p>Create the first school notice using the form.</p></div>}</section></div>
  </div>;
}

function SystemSettings({ token }) {
  const [services, setServices] = useState(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError("");
    axios.get(`${API_BASE}/admin/system/status`, auth(token)).then((response) => {
      if (!cancelled) { setServices(response.data?.services || {}); setNote(response.data?.note || ""); }
    }).catch((requestError) => { if (!cancelled) setError(requestError.response?.data?.message || "Unable to load service configuration status."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token, refreshKey]);

  return <div className="admin-system-panel"><header className="admin-system-heading"><div><p className="admin-system-eyebrow">PLATFORM CONFIGURATION</p><h1>System Settings</h1><p>Configuration presence checks only; no secret values are exposed.</p></div><button className="admin-system-secondary" type="button" onClick={() => setRefreshKey((key)=>key+1)} disabled={loading}><RefreshCw size={16}/>{loading ? "Checking…" : "Refresh checks"}</button></header>
    {error && <div className="admin-system-alert"><AlertCircle size={17}/>{error}</div>}{loading && !services ? <div className="admin-system-loading"><span className="admin-system-spinner"/>Checking configuration…</div> : <section className="admin-system-card"><div className="admin-system-service-list">{Object.entries(services || {}).map(([key,service])=><div className="admin-system-service-row" key={key}><span className="admin-system-service-icon"><Settings2 size={18}/></span><div><strong>{service.label}</strong><small>{service.status === "configured" || service.status === "connected" || service.status === "available" ? "Configured/available" : service.status === "default" ? "Using default" : service.status === "disconnected" ? "Not connected" : "Needs configuration"}</small></div><span className={`admin-system-status-chip ${["configured","connected","available","default"].includes(service.status) ? "good" : "needs"}`}>{service.status.replaceAll("_", " ")}</span></div>)}</div>{note && <p className="admin-system-footnote">{note}</p>}</section>}
    <section className="admin-system-card admin-system-security-note"><ShieldCheck size={20}/><div><h2>Security reminder</h2><p>Keep `.env` out of Git and ZIP uploads. Use provider test mode while developing and rotate secrets if they have ever been exposed. This screen never displays actual credentials.</p></div></section>
  </div>;
}

export default function AdminSystemPanel({ token, view, onNavigate }) {
  if (view === "auditLogs") return <AuditLogs token={token}/>;
  if (view === "notices") return <Notices token={token}/>;
  if (view === "systemSettings") return <SystemSettings token={token}/>;
  return <Overview token={token} onNavigate={onNavigate}/>;
}
