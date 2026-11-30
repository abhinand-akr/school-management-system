import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { CalendarDays, Clock3, Plus, RefreshCw, Search, XCircle } from "lucide-react";
import "./TimetableManager.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DEFAULT_PERIODS = [
  ["09:00", "09:45"], ["09:45", "10:30"], ["10:45", "11:30"],
  ["11:30", "12:15"], ["13:00", "13:45"],
].map(([startTime, endTime]) => ({ startTime, endTime }));

export default function TimetableManager({ token, role }) {
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [entries, setEntries] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [periods, setPeriods] = useState(DEFAULT_PERIODS);
  const [grid, setGrid] = useState({});
  const [filterClassId, setFilterClassId] = useState("");
  const [filterSectionId, setFilterSectionId] = useState("");
  const [filterSubjectId, setFilterSubjectId] = useState("");
  const [filterDay, setFilterDay] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canManage = ["admin", "principal", "clerk", "hr"].includes(role);
  const selectedClass = classes.find((item) => String(item._id) === selectedClassId);
  const sections = selectedClass?.sections || [];
  const selectedSubjects = subjects.filter((subject) => String(subject.classId?._id || subject.classId) === selectedClassId && String(subject.sectionId) === selectedSectionId && subject.status === "active");
  const filterSections = classes.find((item) => String(item._id) === filterClassId)?.sections || [];

  const loadEntries = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterClassId) params.set("classId", filterClassId);
    if (filterSectionId) params.set("sectionId", filterSectionId);
    if (filterSubjectId) params.set("subjectId", filterSubjectId);
    if (filterDay) params.set("dayOfWeek", filterDay);
    const response = await axios.get(`${API_BASE}/timetable${params.toString() ? `?${params}` : ""}`, { headers });
    setEntries(response.data?.timetable || []);
  }, [headers, filterClassId, filterSectionId, filterSubjectId, filterDay]);

  const loadSetup = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [classResponse, subjectResponse] = await Promise.all([
        axios.get(`${API_BASE}/classes`, { headers }),
        axios.get(`${API_BASE}/subjects`, { headers }),
      ]);
      setClasses(classResponse.data?.classes || []);
      setSubjects(subjectResponse.data?.subjects || []);
      await loadEntries();
    } catch (e) { setError(e.response?.data?.message || "Unable to load timetable data."); }
    finally { setLoading(false); }
  }, [headers, loadEntries]);

  useEffect(() => { loadSetup(); }, [loadSetup]);

  async function saveWeeklyGrid(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const slots = [];
    for (const day of DAYS) {
      for (let index = 0; index < periods.length; index += 1) {
        const subjectId = grid[`${day}-${index + 1}`];
        if (subjectId) slots.push({ dayOfWeek: day, periodNumber: index + 1, subjectId });
      }
    }
    if (!slots.length) { setError("Select at least one subject in the weekly timetable."); setSaving(false); return; }
    try {
      const response = await axios.post(`${API_BASE}/timetable/bulk`, { classId: selectedClassId, sectionId: selectedSectionId, periods, slots }, { headers });
      setNotice(response.data?.message || "Weekly timetable saved and published.");
      await loadEntries();
    } catch (e) { setError(e.response?.data?.message || "Unable to save the weekly timetable."); }
    finally { setSaving(false); }
  }

  function updatePeriod(index, key, value) { setPeriods((current) => current.map((period, i) => i === index ? { ...period, [key]: value } : period)); }
  function sectionName(entry) { return entry.classId?.sections?.find((item) => String(item._id) === String(entry.sectionId))?.name || "—"; }
  function downloadPdf() {
    const rows = entries.map((entry) => `<tr><td>${entry.dayOfWeek}</td><td>${entry.startTime}–${entry.endTime}</td><td>${entry.classId?.name || ""} / ${sectionName(entry)}</td><td>${entry.subjectId?.name || ""}</td></tr>`).join("");
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) { setError("Allow pop-ups to print or save this timetable as PDF."); return; }
    printWindow.document.write(`<html><head><title>School Timetable</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{border:1px solid #bbb;padding:9px;text-align:left}th{background:#eee}</style></head><body><h1>School Timetable</h1><p>Generated ${new Date().toLocaleDateString()}</p><table><thead><tr><th>Day</th><th>Time</th><th>Class / Section</th><th>Subject</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    printWindow.document.close(); printWindow.focus(); printWindow.print();
  }

  return <div className="tm-workspace">
    {canManage && <section className="tm-panel">
      <div className="tm-heading"><div><span>WEEKLY SCHEDULE</span><h2>Create class timetable</h2><p>Choose a class and section, then set up to five periods for each day.</p></div><CalendarDays size={22}/></div>
      {error && <div className="tm-alert tm-alert-error">{error}</div>}{notice && <div className="tm-alert tm-alert-success">{notice}</div>}
      <div className="tm-builder-selectors">
        <label>Class<select value={selectedClassId} onChange={(e) => { setSelectedClassId(e.target.value); setSelectedSectionId(""); setGrid({}); }}><option value="">Select class</option>{classes.map((item) => <option key={item._id} value={item._id}>{item.name} · {item.academicYear}</option>)}</select></label>
        <label>Section<select value={selectedSectionId} disabled={!selectedClassId} onChange={(e) => { setSelectedSectionId(e.target.value); setGrid({}); }}><option value="">Select section</option>{sections.map((section) => <option key={section._id} value={section._id}>{section.name}</option>)}</select></label>
      </div>
      {selectedClassId && selectedSectionId && <form onSubmit={saveWeeklyGrid}>
        <div className="tm-period-config"><strong>Period timings</strong>{periods.map((period, index) => <div className="tm-period-time" key={index}><span>Period {index + 1}</span><input aria-label={`Period ${index + 1} start time`} type="time" value={period.startTime} onChange={(e) => updatePeriod(index, "startTime", e.target.value)}/><input aria-label={`Period ${index + 1} end time`} type="time" value={period.endTime} onChange={(e) => updatePeriod(index, "endTime", e.target.value)}/></div>)}</div>
        <div className="tm-grid-wrap"><table className="tm-grid"><thead><tr><th>Day</th>{periods.map((_, index) => <th key={index}>Period {index + 1}</th>)}</tr></thead><tbody>{DAYS.map((day) => <tr key={day}><th>{day}</th>{periods.map((_, index) => <td key={`${day}-${index}`}><select aria-label={`${day} period ${index + 1} subject`} value={grid[`${day}-${index + 1}`] || ""} onChange={(e) => setGrid((current) => ({ ...current, [`${day}-${index + 1}`]: e.target.value }))}><option value="">— Free —</option>{selectedSubjects.map((subject) => <option key={subject._id} value={subject._id}>{subject.name}</option>)}</select></td>)}</tr>)}</tbody></table></div>
        {!selectedSubjects.length && <p className="tm-empty-note">No subjects are configured for this class and section yet. Add subjects first.</p>}
        <button className="tm-primary-button" type="submit" disabled={saving || !selectedSubjects.length}><Plus size={16}/>{saving ? "Saving timetable…" : "Save and publish weekly timetable"}</button>
      </form>}
    </section>}

    <section className="tm-panel">
      <div className="tm-heading"><div><span>ALL CLASS SCHEDULES</span><h2>{role === "teacher" ? "School timetable" : "Published timetables"}</h2><p>{role === "teacher" ? "View all class timetables and filter by class, section, subject or day." : "Students see only their own class and section timetable."}</p></div><div><button type="button" onClick={downloadPdf}>Download / Print PDF</button> <button type="button" onClick={loadSetup}><RefreshCw size={15}/> Refresh</button></div></div>
      <div className="tm-filters">
        <label><Search size={15}/><select aria-label="Filter by class" value={filterClassId} onChange={(e) => { setFilterClassId(e.target.value); setFilterSectionId(""); }}><option value="">All classes</option>{classes.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
        <label><select aria-label="Filter by section" value={filterSectionId} onChange={(e) => setFilterSectionId(e.target.value)} disabled={!filterClassId}><option value="">All sections</option>{filterSections.map((section) => <option key={section._id} value={section._id}>{section.name}</option>)}</select></label>
        <label><select aria-label="Filter by subject" value={filterSubjectId} onChange={(e) => setFilterSubjectId(e.target.value)}><option value="">All subjects</option>{subjects.map((subject) => <option key={subject._id} value={subject._id}>{subject.name}</option>)}</select></label>
        <label><select aria-label="Filter by day" value={filterDay} onChange={(e) => setFilterDay(e.target.value)}><option value="">All days</option>{DAYS.map((day) => <option key={day}>{day}</option>)}</select></label>
        <button type="button" className="tm-filter-button" onClick={() => { setFilterClassId(""); setFilterSectionId(""); setFilterSubjectId(""); setFilterDay(""); }}><XCircle size={15}/> Clear filters</button>
      </div>
      {loading ? <div className="tm-empty"><RefreshCw size={18}/> Loading timetable…</div> : entries.length ? <div className="tm-table-wrap"><table className="tm-table"><thead><tr><th>Day & time</th><th>Class / Section</th><th>Subject</th>{canManage && <th>Action</th>}</tr></thead><tbody>{entries.map((entry) => <tr key={entry._id}><td><strong>{entry.dayOfWeek}</strong><span><Clock3 size={13}/> {entry.startTime}–{entry.endTime}</span></td><td>{entry.classId?.name || "—"}<small>{sectionName(entry)} · {entry.academicYear}</small></td><td>{entry.subjectId?.name || "—"}<small>{entry.subjectId?.code || ""}</small></td>{canManage && <td><button type="button" className="tm-cancel" disabled={saving} onClick={async () => { if (!window.confirm("Cancel this timetable period?")) return; try { await axios.patch(`${API_BASE}/timetable/${entry._id}/cancel`, {}, { headers }); await loadEntries(); } catch (e) { setError(e.response?.data?.message || "Unable to cancel period."); } }}><XCircle size={14}/> Cancel</button></td>}</tr>)}</tbody></table></div> : <div className="tm-empty"><CalendarDays size={24}/><strong>No timetable slots found</strong><span>Choose filters or create a weekly timetable.</span></div>}
    </section>
  </div>;
}
