import { useEffect, useState } from "react";
import axios from "axios";
import { ShieldCheck, ShieldAlert, LoaderCircle } from "lucide-react";
import "./CertificateVerificationPage.css";
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
export default function CertificateVerificationPage() {
  const number = decodeURIComponent(window.location.pathname.split("/").filter(Boolean).pop() || "");
  const [state, setState] = useState({ loading: true, data: null, error: "" });
  useEffect(() => { let active = true; axios.get(`${API_BASE}/certificates/verify/${encodeURIComponent(number)}`).then((r) => { if (active) setState({ loading: false, data: r.data, error: "" }); }).catch((e) => { if (active) setState({ loading: false, data: null, error: e.response?.data?.message || "Unable to verify this certificate." }); }); return () => { active = false; }; }, [number]);
  return (
    <main className="certificate-verify-page">
      <section className="certificate-verify-card">
        <div className="certificate-verify-brand">SCHOOL MANAGEMENT SYSTEM</div>
        {state.loading ? (
          <>
            <LoaderCircle className="certificate-verify-loader" />
            <h1>Verifying certificate</h1>
          </>
        ) : state.data?.valid ? (
          <>
            <ShieldCheck className="certificate-verify-valid" />
            <p className="certificate-verify-eyebrow">AUTHENTIC DOCUMENT</p>
            <h1>Certificate verified</h1>
            <p>This certificate is recorded as active in the school system.</p>
            <dl>
              <dt>Certificate number</dt>
              <dd>{state.data.certificate.certificateNumber}</dd>
              <dt>Certificate</dt>
              <dd>{state.data.certificate.title}</dd>
              <dt>Student</dt>
              <dd>{state.data.certificate.studentName}</dd>
              <dt>Admission number</dt>
              <dd>{state.data.certificate.admissionNumber || "-"}</dd>
              <dt>Issue date</dt>
              <dd>{new Date(state.data.certificate.issueDate).toLocaleDateString("en-IN")}</dd>
            </dl>
          </>
        ) : (
          <>
            <ShieldAlert className="certificate-verify-invalid" />
            <p className="certificate-verify-eyebrow">VERIFICATION RESULT</p>
            <h1>Certificate not valid</h1>
            <p>{state.error || state.data?.message || "This certificate is not active or could not be found."}</p>
          </>
        )}
      </section>
    </main>
  );
}
