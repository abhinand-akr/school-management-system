import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  FileText,
  RefreshCw,
  Wallet,
  ReceiptText,
  Printer,
} from "lucide-react";
import "./StudentFeesPage.css";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

function formatMoney(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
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

function readableMethod(method) {
  const methods = {
    cash: "Cash",
    bank_transfer: "Bank transfer",
    upi: "UPI",
    card: "Card",
    online: "Online payment",
    cheque: "Cheque",
    other: "Other",
  };

  return methods[method] || method || "—";
}

function readableCategory(category) {
  if (!category) return "Fee";

  return category.charAt(0).toUpperCase() + category.slice(1);
}

export default function StudentFeesPage({ token, reloadKey = 0 }) {
  const [fees, setFees] = useState([]);
  const [summary, setSummary] = useState({
    totalFees: 0,
    totalPaid: 0,
    totalBalance: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [expandedFeeId, setExpandedFeeId] = useState("");
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [payingFeeId, setPayingFeeId] = useState("");

  const headers = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  const loadFees = useCallback(async () => {
    if (!token) {
      setFees([]);
      setSummary({
        totalFees: 0,
        totalPaid: 0,
        totalBalance: 0,
      });
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await axios.get(`${API_BASE}/fees/my`, {
        headers,
      });

      const payload = response.data || {};
      const feeList = Array.isArray(payload.fees)
        ? payload.fees
        : [];

      setFees(feeList);

      const calculated = feeList.reduce(
        (totals, fee) => {
          totals.totalFees += Number(fee.amount || 0);
          totals.totalPaid += Number(fee.paidAmount || 0);
          totals.totalBalance += Math.max(
            0,
            Number(fee.amount || 0) -
              Number(fee.paidAmount || 0)
          );

          return totals;
        },
        {
          totalFees: 0,
          totalPaid: 0,
          totalBalance: 0,
        }
      );

      setSummary({
        totalFees: Number.isFinite(
          Number(payload.summary?.totalFees)
        )
          ? Number(payload.summary.totalFees)
          : calculated.totalFees,
        totalPaid: Number.isFinite(
          Number(payload.summary?.totalPaid)
        )
          ? Number(payload.summary.totalPaid)
          : calculated.totalPaid,
        totalBalance: Number.isFinite(
          Number(payload.summary?.totalBalance)
        )
          ? Number(payload.summary.totalBalance)
          : calculated.totalBalance,
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to load your fee records. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [token, headers]);

  useEffect(() => {
    loadFees();
  }, [loadFees, reloadKey]);

  async function payOnline(fee) {
    setPayingFeeId(fee._id);
    setError("");
    setNotice("");
    try {
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = resolve;
          script.onerror = () => reject(new Error("Unable to load the secure payment gateway."));
          document.body.appendChild(script);
        });
      }
      const orderResponse = await axios.post(`${API_BASE}/fees/${fee._id}/online-order`, {}, { headers });
      const { order, keyId } = orderResponse.data || {};
      if (!order?.id || !keyId || !window.Razorpay) throw new Error("The payment gateway did not return a valid order.");
      await new Promise((resolve, reject) => {
        const checkout = new window.Razorpay({
          key: keyId, amount: order.amount, currency: order.currency || "INR",
          name: "School Management System", description: fee.title, order_id: order.id,
          theme: { color: "#718cff" },
          handler: async (gatewayResponse) => {
            try {
              await axios.post(`${API_BASE}/fees/online-payment/verify`, { feeId: fee._id, ...gatewayResponse }, { headers });
              setNotice("Payment was verified. Your fee record has been updated.");
              await loadFees();
              resolve(true);
            } catch (verificationError) {
              reject(new Error(verificationError.response?.data?.message || "Payment verification failed. Contact the school office before retrying."));
            }
          },
          modal: { ondismiss: () => resolve(false) },
        });
        checkout.on("payment.failed", (failure) => reject(new Error(failure.error?.description || "The payment was not completed.")));
        checkout.open();
      });
    } catch (paymentError) {
      setError(paymentError.response?.data?.message || paymentError.message || "Unable to start online payment.");
    } finally {
      setPayingFeeId("");
    }
  }

  function toggleHistory(feeId) {
    setExpandedFeeId((current) =>
      current === feeId ? "" : feeId
    );
  }

  function printReceipt(payment, fee) {
    setSelectedReceipt({ payment, fee });
    setNotice("");
  }

  function handlePrint() {
    if (!selectedReceipt) return;

    window.print();
  }

  const hasFees = fees.length > 0;

  return (
    <div className="student-fees-page">
      <header className="student-fees-header">
        <div>
          <p className="student-fees-eyebrow">
            STUDENT FINANCE
          </p>

          <h1>Fees &amp; Payments</h1>

          <p className="student-fees-subtitle">
            View your school fees, outstanding balance, and payment receipts.
          </p>
        </div>

        <button
          className="student-fees-button student-fees-button-secondary"
          type="button"
          onClick={loadFees}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>

      {error && (
        <div
          className="student-fees-alert student-fees-alert-error"
          role="alert"
        >
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          className="student-fees-alert student-fees-alert-success"
          role="status"
        >
          <CheckCircle2 size={18} />
          <span>{notice}</span>
        </div>
      )}

      <section className="student-fees-summary">
        <article className="student-fees-stat">
          <div className="student-fees-stat-icon">
            <FileText size={20} />
          </div>

          <span>Total fees</span>
          <strong>{formatMoney(summary.totalFees)}</strong>
        </article>

        <article className="student-fees-stat">
          <div className="student-fees-stat-icon student-fees-stat-green">
            <CheckCircle2 size={20} />
          </div>

          <span>Total paid</span>
          <strong>{formatMoney(summary.totalPaid)}</strong>
        </article>

        <article className="student-fees-stat">
          <div className="student-fees-stat-icon student-fees-stat-orange">
            <Wallet size={20} />
          </div>

          <span>Outstanding balance</span>
          <strong>{formatMoney(summary.totalBalance)}</strong>
        </article>

        <article className="student-fees-stat">
          <div className="student-fees-stat-icon student-fees-stat-purple">
            <ReceiptText size={20} />
          </div>

          <span>Fee records</span>
          <strong>{fees.length}</strong>
        </article>
      </section>

      <section className="student-fees-panel">
        <div className="student-fees-panel-heading">
          <div>
            <h2>My fee records</h2>
            <p>
              Your fee assignments and payment status.
            </p>
          </div>

          <CreditCard size={22} />
        </div>

        {loading ? (
          <div className="student-fees-empty">
            <span className="student-fees-spinner" />
            <strong>Loading your fee records…</strong>
          </div>
        ) : !hasFees ? (
          <div className="student-fees-empty">
            <Wallet size={34} />

            <strong>No fee records available</strong>

            <p>
              Your assigned school fees will appear here when
              the school administration creates them.
            </p>
          </div>
        ) : (
          <div className="student-fees-list">
            {fees.map((fee) => {
              const feeId = fee._id;

              const total = Number(fee.amount || 0);
              const paid = Number(fee.paidAmount || 0);
              const balance = Math.max(0, total - paid);

              const progress =
                total > 0
                  ? Math.min(100, Math.max(0, (paid / total) * 100))
                  : 0;

              const payments = Array.isArray(fee.payments)
                ? fee.payments
                : [];

              return (
                <article
                  className="student-fees-card"
                  key={feeId}
                >
                  <div className="student-fees-card-top">
                    <div>
                      <span className="student-fees-category">
                        {readableCategory(fee.category)}
                      </span>

                      <h3>{fee.title}</h3>

                      <p>
                        Academic year: {fee.academicYear || "—"}
                      </p>
                    </div>

                    <span
                      className={`student-fees-status student-fees-status-${fee.status}`}
                    >
                      {fee.status || "pending"}
                    </span>
                  </div>

                  {fee.description && (
                    <p className="student-fees-description">
                      {fee.description}
                    </p>
                  )}

                  <div className="student-fees-amount-grid">
                    <div>
                      <span>Total fee</span>
                      <strong>{formatMoney(total)}</strong>
                    </div>

                    <div>
                      <span>Paid</span>
                      <strong className="student-fees-paid-amount">
                        {formatMoney(paid)}
                      </strong>
                    </div>

                    <div>
                      <span>Balance</span>
                      <strong className="student-fees-balance-amount">
                        {formatMoney(balance)}
                      </strong>
                    </div>

                    <div>
                      <span>Due date</span>
                      <strong>{formatDate(fee.dueDate)}</strong>
                    </div>
                  </div>

                  <div
                    className="student-fees-progress-track"
                    role="progressbar"
                    aria-label={`Payment progress for ${fee.title}`}
                    aria-valuenow={Math.round(progress)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="student-fees-progress-fill"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="student-fees-progress-caption">
                    <span>{Math.round(progress)}% paid</span>
                    <span>
                      {payments.length} recorded payment(s)
                    </span>
                  </div>

                  <div className="student-fees-card-actions">
                    {balance > 0 && fee.status !== "cancelled" && (
                      <button
                        className="student-fees-button student-fees-button-primary"
                        type="button"
                        disabled={payingFeeId === feeId}
                        onClick={() => payOnline(fee)}
                      >
                        <CreditCard size={15} />
                        {payingFeeId === feeId ? "Opening payment…" : `Pay ${formatMoney(balance)} online`}
                      </button>
                    )}
                    <button
                      className="student-fees-button student-fees-button-secondary"
                      type="button"
                      onClick={() => toggleHistory(feeId)}
                    >
                      <ReceiptText size={15} />

                      {expandedFeeId === feeId
                        ? "Hide payment history"
                        : "View payment history"}
                    </button>
                  </div>

                  {expandedFeeId === feeId && (
                    <div className="student-fees-history">
                      <h4>Payment history</h4>

                      {payments.length === 0 ? (
                        <p className="student-fees-no-payments">
                          No payments have been recorded for this fee.
                        </p>
                      ) : (
                        <div className="student-fees-payment-list">
                          {payments.map((payment) => (
                            <div
                              className="student-fees-payment"
                              key={payment._id}
                            >
                              <div className="student-fees-payment-icon">
                                <CheckCircle2 size={17} />
                              </div>

                              <div className="student-fees-payment-info">
                                <strong>
                                  {payment.receiptNumber ||
                                    "Payment receipt"}
                                </strong>

                                <span>
                                  {formatDate(payment.receivedAt)}
                                  {" · "}
                                  {readableMethod(
                                    payment.paymentMethod
                                  )}
                                </span>

                                {payment.transactionReference && (
                                  <small>
                                    Reference:{" "}
                                    {payment.transactionReference}
                                  </small>
                                )}
                              </div>

                              <div className="student-fees-payment-right">
                                <strong>
                                  {formatMoney(payment.amount)}
                                </strong>

                                <button
                                  className="student-fees-receipt-button"
                                  type="button"
                                  onClick={() =>
                                    printReceipt(payment, fee)
                                  }
                                >
                                  <Printer size={14} />
                                  Receipt
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {selectedReceipt && (
        <div
          className="student-fees-receipt-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedReceipt(null);
            }
          }}
        >
          <section
            className="student-fees-receipt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-receipt-title"
          >
            <div className="student-fees-receipt-screen-actions">
              <button
                className="student-fees-button student-fees-button-secondary"
                type="button"
                onClick={() => setSelectedReceipt(null)}
              >
                Close
              </button>

              <button
                className="student-fees-button student-fees-button-primary"
                type="button"
                onClick={handlePrint}
              >
                <Printer size={15} />
                Print receipt
              </button>
            </div>

            <div className="student-fees-print-area">
              <div className="student-fees-receipt-brand">
                <div className="student-fees-receipt-logo">
                  <Wallet size={23} />
                </div>

                <div>
                  <h2 id="student-receipt-title">
                    School Management System
                  </h2>
                  <p>Payment receipt</p>
                </div>
              </div>

              <div className="student-fees-receipt-number">
                <span>Receipt number</span>

                <strong>
                  {selectedReceipt.payment.receiptNumber || "—"}
                </strong>
              </div>

              <div className="student-fees-receipt-divider" />

              <div className="student-fees-receipt-row">
                <span>Fee title</span>
                <strong>{selectedReceipt.fee.title}</strong>
              </div>

              <div className="student-fees-receipt-row">
                <span>Category</span>
                <strong>
                  {readableCategory(selectedReceipt.fee.category)}
                </strong>
              </div>

              <div className="student-fees-receipt-row">
                <span>Academic year</span>
                <strong>
                  {selectedReceipt.fee.academicYear || "—"}
                </strong>
              </div>

              <div className="student-fees-receipt-row">
                <span>Payment date</span>
                <strong>
                  {formatDate(selectedReceipt.payment.receivedAt)}
                </strong>
              </div>

              <div className="student-fees-receipt-row">
                <span>Payment method</span>
                <strong>
                  {readableMethod(
                    selectedReceipt.payment.paymentMethod
                  )}
                </strong>
              </div>

              <div className="student-fees-receipt-row">
                <span>Transaction reference</span>
                <strong>
                  {selectedReceipt.payment.transactionReference || "—"}
                </strong>
              </div>

              <div className="student-fees-receipt-total">
                <span>Amount received</span>
                <strong>
                  {formatMoney(selectedReceipt.payment.amount)}
                </strong>
              </div>

              {selectedReceipt.payment.notes && (
                <div className="student-fees-receipt-notes">
                  <strong>Notes</strong>
                  <p>{selectedReceipt.payment.notes}</p>
                </div>
              )}

              <p className="student-fees-receipt-footer">
                This receipt reflects the payment recorded in the
                School Management System.
              </p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}