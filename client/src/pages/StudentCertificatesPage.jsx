import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import "./StudentCertificatesPage.css";
import {
  Award,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  FileBadge,
  CalendarDays,
  ShieldCheck,
} from "lucide-react";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function readableType(value) {
  if (!value) return "Certificate";

  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function StudentCertificatesPage({ token }) {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [downloadingId, setDownloadingId] = useState("");

  const loadCertificates = useCallback(async () => {
    if (!token) {
      setCertificates([]);
      setLoading(false);
      setError("Please sign in to view your certificates.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await axios.get(
        `${API_BASE}/certificates/my`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setCertificates(response.data?.certificates || []);
    } catch (requestError) {
      setCertificates([]);

      setError(
        requestError.response?.data?.message ||
          "Unable to load certificates. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadCertificates();
  }, [loadCertificates]);

  async function handleDownload(certificate) {
    if (!certificate?._id || !token) return;

    setDownloadingId(certificate._id);
    setError("");
    setNotice("");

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

      const file = new Blob([response.data], {
        type: contentType,
      });

      const downloadUrl = window.URL.createObjectURL(file);
      const anchor = document.createElement("a");

      anchor.href = downloadUrl;
      anchor.download =
        `${certificate.certificateNumber || "certificate"}.pdf`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.setTimeout(() => {
        window.URL.revokeObjectURL(downloadUrl);
      }, 1000);

      setNotice(
        `${certificate.title || "Certificate"} downloaded successfully.`
      );
    } catch (requestError) {
      let message =
        "Unable to download this certificate. Please try again.";

      // The API may return a JSON error as a Blob.
      const responseData = requestError.response?.data;

      if (responseData instanceof Blob) {
        try {
          const text = await responseData.text();
          const parsed = JSON.parse(text);
          message = parsed.message || message;
        } catch {
          // Keep the generic message if the response isn't JSON.
        }
      } else if (responseData?.message) {
        message = responseData.message;
      }

      setError(message);
    } finally {
      setDownloadingId("");
    }
  }

  return (
    <div className="student-certificates-page">
      <header className="student-certificates-header">
        <div>
          <p className="student-certificates-eyebrow">
            STUDENT DOCUMENTS
          </p>

          <h1>My Certificates</h1>

          <p className="student-certificates-subtitle">
            View your school certificates and download official PDF copies.
          </p>
        </div>

        <button
          className="student-certificates-refresh"
          type="button"
          onClick={loadCertificates}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>

      {error && (
        <div
          className="student-certificates-alert student-certificates-error"
          role="alert"
        >
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          className="student-certificates-alert student-certificates-success"
          role="status"
        >
          <CheckCircle2 size={18} />
          <span>{notice}</span>
        </div>
      )}

      <section className="student-certificates-summary">
        <div className="student-certificates-summary-icon">
          <Award size={25} />
        </div>

        <div>
          <span>Available certificates</span>
          <strong>{certificates.length}</strong>
        </div>

        <div className="student-certificates-summary-note">
          <ShieldCheck size={16} />
          <span>Only your own active certificates are displayed.</span>
        </div>
      </section>

      <section className="student-certificates-panel">
        <div className="student-certificates-panel-heading">
          <div>
            <h2>Certificate records</h2>
            <p>
              Certificates issued by your school administration.
            </p>
          </div>

          <FileBadge size={23} />
        </div>

        {loading ? (
          <div className="student-certificates-empty">
            <span className="student-certificates-spinner" />
            <strong>Loading your certificates…</strong>
          </div>
        ) : certificates.length === 0 ? (
          <div className="student-certificates-empty">
            <Award size={38} />

            <strong>No certificates available yet</strong>

            <p>
              Once the school issues a certificate for you, it will appear
              here for viewing and downloading.
            </p>
          </div>
        ) : (
          <div className="student-certificates-grid">
            {certificates.map((certificate) => (
              <article
                className="student-certificate-card"
                key={certificate._id}
              >
                <div className="student-certificate-card-top">
                  <div className="student-certificate-icon">
                    <Award size={25} />
                  </div>

                  <span className="student-certificate-active">
                    <span />
                    Active
                  </span>
                </div>

                <p className="student-certificate-type">
                  {readableType(certificate.certificateType)}
                </p>

                <h3>{certificate.title}</h3>

                {certificate.description && (
                  <p className="student-certificate-description">
                    {certificate.description}
                  </p>
                )}

                <div className="student-certificate-details">
                  <div>
                    <span>Certificate number</span>
                    <strong>
                      {certificate.certificateNumber || "—"}
                    </strong>
                  </div>

                  <div>
                    <span>Issue date</span>
                    <strong>
                      <CalendarDays size={14} />
                      {formatDate(certificate.issueDate)}
                    </strong>
                  </div>

                  {certificate.academicYear && (
                    <div>
                      <span>Academic year</span>
                      <strong>{certificate.academicYear}</strong>
                    </div>
                  )}

                  {certificate.issuedBy?.name && (
                    <div>
                      <span>Issued by</span>
                      <strong>{certificate.issuedBy.name}</strong>
                    </div>
                  )}
                </div>

                <button
                  className="student-certificate-download"
                  type="button"
                  onClick={() => handleDownload(certificate)}
                  disabled={downloadingId === certificate._id}
                >
                  <Download size={17} />

                  {downloadingId === certificate._id
                    ? "Preparing PDF…"
                    : "Download PDF"}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}