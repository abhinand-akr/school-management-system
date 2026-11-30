import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { UserPlus } from "lucide-react";
import "./StudentRegistrationForm.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const emptyForm = { name: "", email: "", dateOfBirth: "", gender: "", phone: "", address: "", parentName: "", parentEmail: "", parentPhone: "", guardianRelationship: "guardian", classId: "", sectionId: "", bloodGroup: "", permanentAddress: "", emergencyContact: "", previousSchool: "", previousClass: "", rollNumber: "" };

export default function StudentRegistrationForm({ token, onRegistered, compact = false }) {
  const [form, setForm] = useState(emptyForm);
  const [classes, setClasses] = useState([]);
  const [saving, setSaving] = useState(false);
  const registrationInFlightRef = useRef(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [documents, setDocuments] = useState([]);
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  useEffect(() => { axios.get(`${API_BASE}/classes`, { headers }).then((r) => setClasses((r.data?.classes || []).filter((item) => item.status === "active"))).catch(() => setClasses([])); }, [headers]);
  const selectedClass = classes.find((item) => String(item._id) === form.classId);
  function update(key, value) { setForm((old) => ({ ...old, [key]: value })); }
  async function submit(event) {
    event.preventDefault();
    if (registrationInFlightRef.current) return;
    registrationInFlightRef.current = true;
    setSaving(true); setError(""); setMessage("");
    try {
      const uploadedDocuments = await Promise.all(documents.map((file) => new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve({ name: file.name, url: String(reader.result || "") }); reader.onerror = () => reject(new Error("Unable to read a selected document.")); reader.readAsDataURL(file); })));
      const response = await axios.post(`${API_BASE}/students/register`, { ...form, academicYear: selectedClass?.academicYear, ...(uploadedDocuments.length ? { documents: uploadedDocuments } : {}) }, { headers });
      setMessage(`${response.data?.message || "Student registered successfully."} Student Login ID: ${response.data?.student?.user?.loginId || "sent by email"}. Parent Login ID: ${response.data?.student?.parent?.loginId || "existing parent account"}.`); setForm(emptyForm); setDocuments([]); onRegistered?.(response.data?.student);
    } catch (e) { setError(e.response?.data?.message || "Unable to register student."); }
    finally { registrationInFlightRef.current = false; setSaving(false); }
  }
  return <section className={`student-register-panel ${compact ? "compact" : ""}`}>
    <div className="student-register-heading"><div><span>ADMISSIONS</span><h2>Register a new student</h2><p>Student and guardian accounts are connected during registration.</p></div><UserPlus size={22}/></div>
    {error && <div className="student-register-message error">{error}</div>}{message && <div className="student-register-message success">{message}</div>}
    <form className="student-register-grid" onSubmit={submit}>
      <label>Student full name<input required maxLength={120} value={form.name} onChange={(e) => update("name", e.target.value)}/></label>
      <label>Student email<input type="email" required value={form.email} onChange={(e) => update("email", e.target.value)}/></label>
      <label>Date of birth<input type="date" required value={form.dateOfBirth} onChange={(e) => update("dateOfBirth", e.target.value)}/></label>
      <label>Gender<select required value={form.gender} onChange={(e) => update("gender", e.target.value)}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></label>
      <label>Blood group<input value={form.bloodGroup} onChange={(e) => update("bloodGroup", e.target.value)} placeholder="Optional"/></label>
      <label>Phone<input value={form.phone} onChange={(e) => update("phone", e.target.value)}/></label>
      <label>Class<select required value={form.classId} onChange={(e) => setForm((old) => ({ ...old, classId: e.target.value, sectionId: "" }))}><option value="">Select class</option>{classes.map((item) => <option key={item._id} value={item._id}>{item.name} · {item.academicYear}</option>)}</select></label>
      <label>Section<select required disabled={!selectedClass} value={form.sectionId} onChange={(e) => update("sectionId", e.target.value)}><option value="">Select section</option>{(selectedClass?.sections || []).map((section) => <option key={section._id} value={section._id}>{section.name}</option>)}</select></label>
      <label>Roll number<input value={form.rollNumber} onChange={(e) => update("rollNumber", e.target.value)}/></label>
      <label>Parent / guardian name<input required value={form.parentName} onChange={(e) => update("parentName", e.target.value)}/></label>
      <label>Parent email<input type="email" required value={form.parentEmail} onChange={(e) => update("parentEmail", e.target.value)}/></label>
      <label>Parent phone<input required value={form.parentPhone} onChange={(e) => update("parentPhone", e.target.value)}/></label>
      <label>Relationship<select value={form.guardianRelationship} onChange={(e) => update("guardianRelationship", e.target.value)}><option value="father">Father</option><option value="mother">Mother</option><option value="guardian">Guardian</option><option value="grandparent">Grandparent</option><option value="other">Other</option></select></label>
      <label>Previous school<input value={form.previousSchool} onChange={(e) => update("previousSchool", e.target.value)}/></label>
      <label>Previous class<input value={form.previousClass} onChange={(e) => update("previousClass", e.target.value)}/></label>
      <label>Emergency contact<input value={form.emergencyContact} onChange={(e) => update("emergencyContact", e.target.value)}/></label>
      <label className="wide">Current address<textarea rows="2" value={form.address} onChange={(e) => update("address", e.target.value)}/></label>
      <label className="wide">Permanent address<textarea rows="2" value={form.permanentAddress} onChange={(e) => update("permanentAddress", e.target.value)}/></label>
      <label className="wide">Documents (optional)<input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => { const selected = Array.from(e.target.files || []); if (selected.length > 3) { setError("You can attach up to 3 optional documents."); e.target.value = ""; return; } if (selected.some(file => file.size > 2 * 1024 * 1024)) { setError("Each optional document must be 2 MB or smaller."); e.target.value = ""; return; } setDocuments(selected); }} /><small>Birth certificate, transfer certificate or other supporting files. You can register without uploading documents.</small></label>
      <button type="submit" disabled={saving || !selectedClass || !form.sectionId}><UserPlus size={16}/>{saving ? "Registering…" : "Register student"}</button>
    </form>
  </section>;
}
