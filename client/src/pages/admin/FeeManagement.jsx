import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  Search,
  Wallet,
  ReceiptText,
  X,
} from "lucide-react";
import "./FeeManagement.css";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const CATEGORIES = [
  ["tuition", "Tuition"],
  ["admission", "Admission"],
  ["examination", "Examination"],
  ["transport", "Transport"],
  ["library", "Library"],
  ["other", "Other"],
];

const METHODS = [
  ["cash", "Cash"],
  ["bank_transfer", "Bank transfer"],
  ["upi", "UPI"],
  ["card", "Card (received by school)"],
  ["cheque", "Cheque"],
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

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function studentName(student) {
  return student?.user?.name || student?.name || "Student";
}

function studentEmail(student) {
  return student?.user?.email || student?.email || "";
}

export default function FeeManagement({ token, role, reloadKey = 0 }) {
  const canManage = ["admin", "principal", "clerk"].includes(role);

  const [students, setStudents] = useState([]);
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingFee, setSavingFee] = useState(false);
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFee, setPaymentFee] = useState(null);
  const [paymentHistoryFeeId, setPaymentHistoryFeeId] = useState("");
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [loadingPaymentHistory, setLoadingPaymentHistory] = useState(false);

  const [feeForm, setFeeForm] = useState({
    studentId: "",
    title: "Tuition Fee",
    category: "tuition",
    academicYear: "2026-2027",
    amount: "",
    dueDate: todayLocal(),
    description: "",
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    paymentMethod: "cash",
    transactionReference: "",
    notes: "",
  });

  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");

    try {
      const feeResponse = await axios.get(`${API_BASE}/fees`, { headers });
      setFees(feeResponse.data?.fees || []);

      if (canManage) {
        try {
          const studentResponse = await axios.get(`${API_BASE}/students`, { headers });
          const studentList = studentResponse.data?.students || [];
          setStudents(studentList);
          setFeeForm((current) => ({
            ...current,
            studentId: current.studentId || studentList[0]?._id || "",
          }));
        } catch (studentError) {
          setStudents([]);
          setError(
            studentError.response?.data?.message ||
              "Fee records loaded, but the student list could not be loaded. You can enter a Student ID manually below."
          );
        }
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load fee records. Check your role permissions and API connection."
      );
    } finally {
      setLoading(false);
    }
  }, [token, headers, canManage]);

  useEffect(() => {
    loadData();
  }, [loadData, reloadKey]);

  async function handleCreateFee(event) {
    event.preventDefault();
    setSavingFee(true);
    setError("");
    setNotice("");

    try {
      const response = await axios.post(
        `${API_BASE}/fees`,
        {
          ...feeForm,
          amount: Number(feeForm.amount),
        },
        { headers }
      );

      setNotice(response.data?.message || "Fee created successfully.");
      setFeeForm((current) => ({
        ...current,
        title: "",
        amount: "",
        description: "",
      }));
      await loadData();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to create the fee record."
      );
    } finally {
      setSavingFee(false);
    }
  }

  function openPaymentForm(fee) {
    const balance = Math.max(
      0,
      Number(fee.amount || 0) - Number(fee.paidAmount || 0)
    );

    setPaymentFee(fee);
    setPaymentForm({
      amount: balance.toFixed(2),
      paymentMethod: "cash",
      transactionReference: "",
      notes: "",
    });
    setError("");
    setNotice("");
  }

  async function handleRecordPayment(event) {
    event.preventDefault();
    if (!paymentFee?._id) return;

    setRecordingPayment(true);
    setError("");
    setNotice("");

    try {
      const response = await axios.post(
        `${API_BASE}/fees/${paymentFee._id}/payments`,
        {
          ...paymentForm,
          amount: Number(paymentForm.amount),
        },
        { headers }
      );

      const receiptNumber = response.data?.receipt?.receiptNumber;
      setNotice(
        `${response.data?.message || "Payment recorded successfully."}${
          receiptNumber ? ` Receipt: ${receiptNumber}.` : ""
        }`
      );
      setPaymentFee(null);
      await loadData();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to record the payment."
      );
    } finally {
      setRecordingPayment(false);
    }
  }

  async function togglePaymentHistory(fee) {
    if (paymentHistoryFeeId === fee._id) {
      setPaymentHistoryFeeId("");
      setPaymentHistory([]);
      return;
    }

    setPaymentHistoryFeeId(fee._id);
    setPaymentHistory([]);
    setLoadingPaymentHistory(true);
    setError("");

    try {
      const response = await axios.get(
        `${API_BASE}/fees/${fee._id}/payments`,
        { headers }
      );
      setPaymentHistory(response.data?.payments || []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load payment history."
      );
      setPaymentHistoryFeeId("");
    } finally {
      setLoadingPaymentHistory(false);
    }
  }

  const visibleFees = fees.filter((fee) => {
    const query = search.trim().toLowerCase();
    const name = studentName(fee.student).toLowerCase();
    const admission = String(fee.student?.admissionNumber || "").toLowerCase();
    const matchesSearch =
      !query ||
      [fee.title, fee.category, fee.academicYear, name, admission]
        .some((value) => String(value || "").toLowerCase().includes(query));
    const matchesStatus = statusFilter === "all" || fee.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totals = fees.reduce(
    (acc, fee) => {
      acc.amount += Number(fee.amount || 0);
      acc.paid += Number(fee.paidAmount || 0);
      acc.balance += Math.max(
        0,
        Number(fee.amount || 0) - Number(fee.paidAmount || 0)
      );
      return acc;
    },
    { amount: 0, paid: 0, balance: 0 }
  );

  return (
    <div className="fee-management">
      <div className="fee-page-heading">
        <div>
          <p className="fee-eyebrow">FINANCE ADMINISTRATION</p>
          <h1>Fees & Payments</h1>
          <p>Create student fee records, record receipts, and track outstanding balances.</p>
        </div>
        <button
          className="fee-secondary-button"
          type="button"
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && (
        <div className="fee-alert fee-alert-error" role="alert">
          <AlertCircle size={18} /> <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
            <X size={15} />
          </button>
        </div>
      )}
      {notice && (
        <div className="fee-alert fee-alert-success" role="status">
          <CheckCircle2 size={18} /> <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">
            <X size={15} />
          </button>
        </div>
      )}

      <section className="fee-summary-grid">
        <article className="fee-summary-card">
          <span>Total fees</span>
          <strong>{formatMoney(totals.amount)}</strong>
        </article>
        <article className="fee-summary-card">
          <span>Collected</span>
          <strong>{formatMoney(totals.paid)}</strong>
        </article>
        <article className="fee-summary-card">
          <span>Outstanding</span>
          <strong>{formatMoney(totals.balance)}</strong>
        </article>
        <article className="fee-summary-card">
          <span>Fee records</span>
          <strong>{fees.length}</strong>
        </article>
      </section>

      {canManage && (
        <section className="fee-panel">
          <div className="fee-panel-heading">
            <div>
              <h2>Create a fee record</h2>
              <p>Assign a fee to a student. Payments can be added afterward.</p>
            </div>
            <Wallet size={22} />
          </div>

          <form className="fee-form-grid" onSubmit={handleCreateFee}>
              <label>
                Student *
                {students.length > 0 ? (
                  <select
                    value={feeForm.studentId}
                    onChange={(event) => setFeeForm((current) => ({ ...current, studentId: event.target.value }))}
                    required
                  >
                    <option value="">Select a student</option>
                    {students.map((student) => (
                      <option key={student._id} value={student._id}>
                        {studentName(student)}{student.admissionNumber ? ` · ${student.admissionNumber}` : ""}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={feeForm.studentId}
                    onChange={(event) => setFeeForm((current) => ({ ...current, studentId: event.target.value }))}
                    placeholder="Paste the student's MongoDB ID"
                    required
                  />
                )}
              </label>
              <label>
                Fee title *
                <input
                  value={feeForm.title}
                  onChange={(event) => setFeeForm((current) => ({ ...current, title: event.target.value }))}
                  placeholder="e.g. Term 1 Tuition"
                  maxLength={150}
                  required
                />
              </label>
              <label>
                Category *
                <select value={feeForm.category} onChange={(event) => setFeeForm((current) => ({ ...current, category: event.target.value }))}>
                  {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>
                Academic year *
                <input
                  value={feeForm.academicYear}
                  onChange={(event) => setFeeForm((current) => ({ ...current, academicYear: event.target.value }))}
                  placeholder="2026-2027"
                  pattern="\d{4}-\d{4}"
                  required
                />
              </label>
              <label>
                Amount (INR) *
                <input type="number" min="0.01" step="0.01" value={feeForm.amount} onChange={(event) => setFeeForm((current) => ({ ...current, amount: event.target.value }))} required />
              </label>
              <label>
                Due date *
                <input type="date" value={feeForm.dueDate} onChange={(event) => setFeeForm((current) => ({ ...current, dueDate: event.target.value }))} required />
              </label>
              <label className="fee-form-wide">
                Description (optional)
                <textarea rows={2} maxLength={1000} value={feeForm.description} onChange={(event) => setFeeForm((current) => ({ ...current, description: event.target.value }))} placeholder="Additional information about this fee" />
              </label>
              <div className="fee-form-actions fee-form-wide">
                <button className="fee-primary-button" type="submit" disabled={savingFee || !feeForm.studentId}>
                  <Wallet size={16} /> {savingFee ? "Creating…" : "Create fee"}
                </button>
              </div>
          </form>
        </section>
      )}

      <section className="fee-panel">
        <div className="fee-panel-heading fee-list-heading">
          <div>
            <h2>Fee records</h2>
            <p>{visibleFees.length} record(s) displayed</p>
          </div>
          <div className="fee-filters">
            <label className="fee-search">
              <Search size={16} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student or fee" aria-label="Search fee records" />
            </label>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter fees by status">
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="fee-empty">Loading fee records…</div>
        ) : visibleFees.length === 0 ? (
          <div className="fee-empty"><ReceiptText size={28} /><strong>No fee records found</strong><span>Create a fee record or change the filters.</span></div>
        ) : (
          <div className="fee-table-wrap">
            <table className="fee-table">
              <thead>
                <tr><th>Student / Fee</th><th>Due date</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {visibleFees.map((fee) => {
                  const balance = Math.max(0, Number(fee.amount || 0) - Number(fee.paidAmount || 0));
                  return (
                    <Fragment key={fee._id}>
                      <tr>
                        <td>
                          <strong>{studentName(fee.student)}</strong>
                          <span>{studentEmail(fee.student)}</span>
                          <span>{fee.title} · {fee.academicYear}</span><span>{fee.invoiceNumber || "Invoice will be assigned on next save"}</span>
                        </td>
                        <td>{formatDate(fee.dueDate)}</td>
                        <td>{formatMoney(fee.amount)}</td>
                        <td>{formatMoney(fee.paidAmount)}</td>
                        <td><strong>{formatMoney(balance)}</strong></td>
                        <td><span className={`fee-status fee-status-${fee.status}`}>{fee.status}</span></td>
                        <td>
                          <div className="fee-row-actions">
                            {canManage && balance > 0 && fee.status !== "cancelled" && (
                              <button className="fee-small-button" type="button" onClick={() => openPaymentForm(fee)}><CreditCard size={14} /> Record payment</button>
                            )}
                            <button className="fee-small-button fee-small-secondary" type="button" onClick={async () => { try { const response = await axios.get(`${API_BASE}/fees/${fee._id}/invoice`, { headers, responseType: "blob" }); const url = URL.createObjectURL(response.data); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${fee.invoiceNumber || "fee-invoice"}.pdf`; anchor.click(); URL.revokeObjectURL(url); } catch (requestError) { setError(requestError.response?.data?.message || "Unable to download invoice."); } }}><ReceiptText size={14} /> Invoice</button>
                            <button className="fee-small-button fee-small-secondary" type="button" onClick={() => togglePaymentHistory(fee)}>{paymentHistoryFeeId === fee._id ? "Hide history" : "History"}</button>
                          </div>
                        </td>
                      </tr>
                      {paymentHistoryFeeId === fee._id && (
                        <tr>
                          <td colSpan={7}>
                            {loadingPaymentHistory ? "Loading payments…" : paymentHistory.length ? (
                              <div className="fee-payment-history">
                                {paymentHistory.map((payment) => (
                                  <div key={payment._id} className="fee-payment-history-row">
                                    <span><strong>{payment.receiptNumber}</strong><small>{formatDate(payment.receivedAt)} · {payment.paymentMethod}</small></span>
                                    <strong>{formatMoney(payment.amount)}</strong>
                                  </div>
                                ))}
                              </div>
                            ) : <span className="fee-empty-inline">No completed payments recorded.</span>}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {paymentFee && (
        <div className="fee-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaymentFee(null); }}>
          <section className="fee-payment-modal" role="dialog" aria-modal="true" aria-labelledby="fee-payment-heading">
            <button className="fee-modal-close" type="button" onClick={() => setPaymentFee(null)} aria-label="Close payment form"><X size={18} /></button>
            <p className="fee-eyebrow">PAYMENT RECEIPT</p>
            <h2 id="fee-payment-heading">Record payment</h2>
            <p>{studentName(paymentFee.student)} · {paymentFee.title}</p>
            <div className="fee-modal-balance">Outstanding: <strong>{formatMoney(Number(paymentFee.amount || 0) - Number(paymentFee.paidAmount || 0))}</strong></div>
            <form className="fee-form-grid" onSubmit={handleRecordPayment}>
              <label>
                Amount (INR) *
                <input type="number" min="0.01" max={Math.max(0, Number(paymentFee.amount || 0) - Number(paymentFee.paidAmount || 0))} step="0.01" value={paymentForm.amount} onChange={(event) => setPaymentForm((current) => ({ ...current, amount: event.target.value }))} required />
              </label>
              <label>
                Payment method *
                <select value={paymentForm.paymentMethod} onChange={(event) => setPaymentForm((current) => ({ ...current, paymentMethod: event.target.value }))}>
                  {METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="fee-form-wide">
                Transaction reference (optional)
                <input value={paymentForm.transactionReference} onChange={(event) => setPaymentForm((current) => ({ ...current, transactionReference: event.target.value }))} maxLength={150} placeholder="UPI reference or cheque number" />
              </label>
              <label className="fee-form-wide">
                Notes (optional)
                <textarea rows={2} value={paymentForm.notes} onChange={(event) => setPaymentForm((current) => ({ ...current, notes: event.target.value }))} maxLength={500} />
              </label>
              <div className="fee-form-actions fee-form-wide">
                <button className="fee-secondary-button" type="button" onClick={() => setPaymentFee(null)}>Cancel</button>
                <button className="fee-primary-button" type="submit" disabled={recordingPayment}>{recordingPayment ? "Saving…" : "Save payment"}</button>
              </div>
            </form>
            <p className="fee-modal-footnote">This records a payment already received by the school; it does not charge a card or UPI account.</p>
          </section>
        </div>
      )}
    </div>
  );
}
