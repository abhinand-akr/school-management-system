import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { BadgeIndianRupee, CheckCircle2, Clock3, FileText, Plus, RefreshCw, ShieldCheck, XCircle, AlertCircle } from "lucide-react";
import "./ProgramExpenses.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};
const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value || 0));
const dateLabel = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
const initialForm = () => ({ programName: "", category: "school_program", description: "", amount: "", expenseDate: today(), receiptUrl: "" });

export default function ProgramExpenses({ token, role }) {
  const isHR = role === "hr";
  const canSubmit = ["teacher", "clerk", "principal"].includes(role);
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const [claims, setClaims] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pendingCount = claims.filter((claim) => claim.status === "submitted").length;

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.get(`${API_BASE}/operations/expenses`, { headers });
      setClaims(response.data?.claims || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to load program expense claims.");
    } finally {
      setLoading(false);
    }
  }, [headers]);

  useEffect(() => { loadClaims(); }, [loadClaims]);

  async function submitExpense(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await axios.post(`${API_BASE}/operations/expenses`, { ...form, amount: Number(form.amount) }, { headers });
      setNotice(response.data?.message || "Program expense submitted to HR.");
      setForm(initialForm());
      await loadClaims();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to submit this expense.");
    } finally {
      setSaving(false);
    }
  }

  async function reviewClaim(claim, status) {
    const verb = status === "approved" ? "Approve" : status === "rejected" ? "Reject" : "Mark as reimbursed";
    if (!window.confirm(`${verb} the expense for “${claim.programName || claim.description}” (${money(claim.amount)})?`)) return;
    const reviewNote = window.prompt("Add an optional HR review note:", claim.reviewNote || "");
    if (reviewNote === null) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await axios.patch(`${API_BASE}/operations/expenses/${claim._id}/review`, { status, reviewNote }, { headers });
      setNotice(response.data?.message || `Expense ${status}.`);
      await loadClaims();
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to update this expense.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pe-page">
      <div className="pe-heading">
        <div><p className="pe-eyebrow">SCHOOL PROGRAM FINANCE</p><h1>{isHR ? "Program Expense Approvals" : "Program Expenses"}</h1><p>{isHR ? "Review program spending submitted by teachers, clerks, and the Principal." : "Submit a school program expense and track the HR approval decision."}</p></div>
        <button type="button" className="pe-refresh" disabled={loading || saving} onClick={loadClaims}><RefreshCw size={15} /> Refresh</button>
      </div>
      {error && <div className="pe-alert pe-error"><AlertCircle size={16} />{error}</div>}
      {notice && <div className="pe-alert pe-success"><CheckCircle2 size={16} />{notice}</div>}

      {canSubmit && <section className="pe-panel">
        <div className="pe-panel-heading"><span><Plus size={17} /></span><div><h2>Submit a program expense</h2><p>All submissions are marked pending and must be reviewed by HR.</p></div></div>
        <form className="pe-form" onSubmit={submitExpense}>
          <label>Program / event name<input required maxLength={180} placeholder="e.g. Annual Arts Festival 2026" value={form.programName} onChange={(event) => setForm({ ...form, programName: event.target.value })} /></label>
          <label>Expense category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option value="school_program">School program</option><option value="travel">Travel</option><option value="supplies">Supplies</option><option value="training">Training</option><option value="communication">Communication</option><option value="maintenance">Maintenance</option><option value="other">Other</option></select></label>
          <label>Amount (₹)<input type="number" required min="0.01" step="0.01" max="100000000" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label>
          <label>Expense date<input type="date" required value={form.expenseDate} onChange={(event) => setForm({ ...form, expenseDate: event.target.value })} /></label>
          <label className="pe-wide">Purpose / expense details<textarea required rows={3} maxLength={2000} placeholder="Describe the items or services paid for…" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          <label className="pe-wide">Receipt URL (optional)<input type="url" maxLength={1000} placeholder="https://…" value={form.receiptUrl} onChange={(event) => setForm({ ...form, receiptUrl: event.target.value })} /></label>
          <div className="pe-actions"><button type="submit" disabled={saving}><Plus size={15} />{saving ? "Submitting…" : "Submit to HR"}</button><span><ShieldCheck size={14} /> Approval can only be completed by an HR account.</span></div>
        </form>
      </section>}

      <section className="pe-panel">
        <div className="pe-panel-heading"><span><FileText size={17} /></span><div><h2>{isHR ? "All program expense claims" : "My submitted expenses"}</h2><p>{isHR ? `${pendingCount} awaiting HR review · ${claims.length} total` : `${claims.length} record${claims.length === 1 ? "" : "s"}`}</p></div></div>
        {loading ? <div className="pe-empty"><RefreshCw size={18} /> Loading expense records…</div> : claims.length ? <div className="pe-list">{claims.map((claim) => <article className="pe-claim" key={claim._id}>
          <div className="pe-claim-main"><div className="pe-claim-icon"><BadgeIndianRupee size={19} /></div><div className="pe-claim-info"><strong>{claim.programName || "School expense"}</strong><span>{claim.employee?.name || "Staff member"} · {claim.employee?.role || "Staff"} · {dateLabel(claim.expenseDate)}</span><p>{claim.description}</p>{claim.reviewNote && <small>HR note: {claim.reviewNote}</small>}{claim.receiptUrl && <a href={claim.receiptUrl} target="_blank" rel="noreferrer">View receipt</a>}</div></div>
          <div className="pe-claim-side"><strong>{money(claim.amount)}</strong><span className={`pe-status pe-${claim.status}`}>{claim.status}</span>{isHR && claim.status === "submitted" && <div className="pe-review-buttons"><button type="button" disabled={saving} onClick={() => reviewClaim(claim, "approved")}><CheckCircle2 size={13} /> Approve</button><button type="button" disabled={saving} onClick={() => reviewClaim(claim, "rejected")}><XCircle size={13} /> Reject</button></div>}{isHR && claim.status === "approved" && <button type="button" className="pe-reimburse" disabled={saving} onClick={() => reviewClaim(claim, "reimbursed")}><CheckCircle2 size={13} /> Mark reimbursed</button>}</div>
        </article>)}</div> : <div className="pe-empty"><Clock3 size={22} /><strong>No program expenses found</strong><span>{isHR ? "New submissions from staff will appear here." : "Submit a school program expense to begin tracking approvals."}</span></div>}
      </section>
    </div>
  );
}
