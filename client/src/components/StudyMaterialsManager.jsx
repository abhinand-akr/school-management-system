import { useEffect, useState } from "react";
import axios from "axios";
import {
  Archive,
  BookOpen,
  FileText,
  RefreshCw,
  Upload,
} from "lucide-react";
import StudyMaterialResource from "./StudyMaterialResource";
import "./StudyMaterialsManager.css";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MIME_BY_EXTENSION = {
  ".doc": "application/msword",
  ".docx":
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".txt": "text/plain",
  ".xls": "application/vnd.ms-excel",
  ".xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
const SUPPORTED_MIME_TYPES = new Set(Object.values(MIME_BY_EXTENSION));

function getSubjectTarget(subject, classes) {
  const classId = String(subject.classId?._id || subject.classId || "");
  const sectionId = String(subject.sectionId?._id || subject.sectionId || "");
  const classRecord = classes.find(
    (item) => String(item._id) === classId
  );
  const section = classRecord?.sections?.find(
    (item) => String(item._id) === sectionId
  );

  return {
    classId,
    sectionId,
    className:
      subject.className || subject.classId?.name || classRecord?.name || "Class",
    sectionName: subject.sectionName || section?.name || "Section",
  };
}

function resolveMimeType(file) {
  const extension = `.${file.name.split(".").pop()?.toLowerCase() || ""}`;
  const browserType = file.type.toLowerCase();
  return SUPPORTED_MIME_TYPES.has(browserType)
    ? browserType
    : MIME_BY_EXTENSION[extension] || browserType;
}

function readFileAsDataUrl(file, mimeType) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () =>
      reject(new Error("Unable to read the selected study material."));
    reader.readAsDataURL(new Blob([file], { type: mimeType }));
  });
}

function formatFileSize(size) {
  if (!size) return "";
  if (size < 1024 * 1024) return `${Math.ceil(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default function StudyMaterialsManager({
  token,
  role,
  classes = [],
  subjects = [],
}) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    subjectId: "",
    resourceType: "link",
    fileUrl: "",
    file: null,
    status: "published",
  });

  const activeSubjects = subjects.filter(
    (subject) => subject.status === "active"
  );
  const subjectOptions = activeSubjects
    .map((subject) => ({
      subject,
      target: getSubjectTarget(subject, classes),
    }))
    .filter(({ target }) => target.classId && target.sectionId);
  const selectedSubject = subjectOptions.find(
    ({ subject }) => String(subject._id) === String(form.subjectId)
  );

  async function loadMaterials() {
    if (!token) return;
    setLoading(true);
    setLoadError("");
    try {
      const response = await axios.get(`${API_BASE}/study-materials`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setMaterials(response.data?.materials || []);
    } catch (requestError) {
      setLoadError(
        requestError.response?.data?.message ||
          "Unable to load study materials."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMaterials();
  }, [token]);

  function chooseFile(event) {
    const file = event.target.files?.[0] || null;
    if (!file) return;

    setForm((current) => ({
      ...current,
      file,
      fileUrl: "",
      resourceType:
        resolveMimeType(file) === "application/pdf"
          ? "pdf"
          : resolveMimeType(file).startsWith("image/")
            ? "image"
            : "document",
    }));
    setError("");
  }

  async function submitMaterial(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!selectedSubject) {
      setError("Choose a subject with an active class and section.");
      return;
    }
    if (!form.file && !form.fileUrl.trim()) {
      setError("Choose a file to upload or provide an external resource link.");
      return;
    }

    let uploadedFile = null;
    if (form.file) {
      const mimeType = resolveMimeType(form.file);
      if (!SUPPORTED_MIME_TYPES.has(mimeType)) {
        setError("Upload a PDF, Office document, image, or TXT file.");
        return;
      }
      if (form.file.size > MAX_FILE_SIZE_BYTES) {
        setError("Study material files must be 5 MB or smaller.");
        return;
      }
      try {
        uploadedFile = {
          fileName: form.file.name,
          mimeType,
          fileSizeBytes: form.file.size,
          fileData: await readFileAsDataUrl(form.file, mimeType),
        };
      } catch (readError) {
        setError(readError.message);
        return;
      }
    }

    setSaving(true);
    try {
      const response = await axios.post(
        `${API_BASE}/study-materials`,
        {
          title: form.title,
          description: form.description,
          resourceType: form.resourceType,
          fileUrl: uploadedFile ? "" : form.fileUrl.trim(),
          ...(uploadedFile || {}),
          classId: selectedSubject.target.classId,
          sectionId: selectedSubject.target.sectionId,
          subjectId: selectedSubject.subject._id,
          status: form.status,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setNotice(
        response.data?.message || "Study material saved successfully."
      );
      setForm((current) => ({
        ...current,
        title: "",
        description: "",
        fileUrl: "",
        file: null,
      }));
      setFileInputKey((current) => current + 1);
      await loadMaterials();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to upload this study material."
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(material, status) {
    setUpdatingId(material._id);
    setError("");
    setNotice("");
    try {
      const response = await axios.patch(
        `${API_BASE}/study-materials/${material._id}/status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setNotice(response.data?.message || "Study material status updated.");
      await loadMaterials();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Unable to update this study material."
      );
    } finally {
      setUpdatingId("");
    }
  }

  const canSubmit = subjectOptions.length > 0;

  return (
    <div className={`study-materials-manager study-materials-manager-${role}`}>
      <section className="study-materials-panel">
        <div className="study-materials-heading">
          <div>
            <h2><Upload size={19} /> Share study material</h2>
            <p>
              Publish a resource for the selected class. Published materials
              are available in student and parent portals.
            </p>
          </div>
        </div>

        {error && <div className="study-materials-alert error" role="alert">{error}</div>}
        {notice && <div className="study-materials-alert success" role="status">{notice}</div>}

        {!canSubmit ? (
          <div className="study-materials-empty">
            <BookOpen size={22} />
            <strong>No active subject assignments</strong>
            <p>
              {role === "teacher"
                ? "Ask the school administrator to assign you a subject before uploading materials."
                : "Create an active subject assignment before uploading materials."}
            </p>
          </div>
        ) : (
          <form className="study-materials-form" onSubmit={submitMaterial}>
            <label>
              Title
              <input
                required
                maxLength={200}
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
              />
            </label>

            <label>
              Subject · Class · Section
              <select
                required
                value={form.subjectId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    subjectId: event.target.value,
                  }))
                }
              >
                <option value="">Select a subject</option>
                {subjectOptions.map(({ subject, target }) => (
                  <option key={subject._id} value={subject._id}>
                    {subject.name} · {target.className} · {target.sectionName}
                  </option>
                ))}
              </select>
            </label>

            <label className="study-materials-wide">
              Description
              <textarea
                rows={3}
                maxLength={2000}
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
              />
            </label>

            <label>
              Upload a file
              <input
                key={fileInputKey}
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png"
                disabled={Boolean(form.fileUrl)}
                onChange={chooseFile}
              />
              <small>PDF, Office, image, or TXT · maximum 5 MB</small>
            </label>

            <label>
              External resource link
              <input
                type="url"
                maxLength={2000}
                placeholder="https://..."
                value={form.fileUrl}
                disabled={Boolean(form.file)}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    fileUrl: event.target.value,
                    resourceType: "link",
                  }))
                }
              />
              <small>Use a trusted HTTPS link for videos or online resources.</small>
            </label>

            {!form.file && form.fileUrl && (
              <label>
                Resource type
                <select
                  value={form.resourceType}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      resourceType: event.target.value,
                    }))
                  }
                >
                  <option value="link">Link</option>
                  <option value="video">Video</option>
                  <option value="other">Other</option>
                </select>
              </label>
            )}

            <label>
              Visibility
              <select
                value={form.status}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
              >
                <option value="published">Publish now</option>
                <option value="draft">Save as draft</option>
              </select>
              <small>Published materials are visible to students and parents.</small>
            </label>

            {form.file && (
              <div className="study-materials-file-selected">
                <FileText size={17} />
                <span>{form.file.name} · {formatFileSize(form.file.size)}</span>
                <button
                  type="button"
                  onClick={() => {
                    setForm((current) => ({ ...current, file: null }));
                    setFileInputKey((current) => current + 1);
                  }}
                >
                  Remove file
                </button>
              </div>
            )}

            <button
              className="study-materials-submit"
              type="submit"
              disabled={saving || !form.subjectId}
            >
              <Upload size={16} />
              {saving
                ? "Uploading…"
                : form.status === "published"
                  ? "Upload and publish"
                  : "Save as draft"}
            </button>
          </form>
        )}
      </section>

      <section className="study-materials-panel">
        <div className="study-materials-heading">
          <div>
            <h2><BookOpen size={19} /> Shared resources</h2>
            <p>Manage publication status and review your class materials.</p>
          </div>
          <button
            className="study-materials-refresh"
            type="button"
            disabled={loading}
            onClick={loadMaterials}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {loading ? (
          <p className="study-materials-loading">Loading study materials…</p>
        ) : loadError ? (
          <div className="study-materials-alert error" role="alert">
            {loadError}
            <button type="button" onClick={loadMaterials}>Try again</button>
          </div>
        ) : materials.length ? (
          <div className="study-materials-list">
            {materials.map((material) => {
              const status = material.status || "draft";
              const subject = activeSubjects.find(
                (item) =>
                  String(item._id) ===
                  String(material.subjectId?._id || material.subjectId)
              );
              const target = subject
                ? getSubjectTarget(subject, classes)
                : null;

              return (
                <article className="study-material-card" key={material._id}>
                  <div className="study-material-card-content">
                    <span className={`study-material-status status-${status}`}>
                      {status}
                    </span>
                    <h3>{material.title}</h3>
                    <p>
                      {material.subjectId?.name || subject?.name || "Subject"}
                      {" · "}
                      {material.classId?.name ||
                        target?.className ||
                        "Class"}
                      {" · "}
                      {material.sectionName ||
                        target?.sectionName ||
                        "Section"}
                    </p>
                    {material.description && <small>{material.description}</small>}
                    {material.fileName && (
                      <small className="study-material-file-meta">
                        {material.fileName}
                        {material.fileSizeBytes
                          ? ` · ${formatFileSize(material.fileSizeBytes)}`
                          : ""}
                      </small>
                    )}
                  </div>

                  <div className="study-material-actions">
                    <StudyMaterialResource
                      material={material}
                      token={token}
                      className="study-materials-resource-button"
                      onError={setError}
                    />
                    {status !== "archived" && (
                      <button
                        type="button"
                        disabled={updatingId === material._id}
                        onClick={() =>
                          changeStatus(
                            material,
                            status === "published" ? "draft" : "published"
                          )
                        }
                      >
                        {status === "published" ? "Unpublish" : "Publish"}
                      </button>
                    )}
                    {status !== "archived" && (
                      <button
                        className="study-material-archive"
                        type="button"
                        disabled={updatingId === material._id}
                        onClick={() => changeStatus(material, "archived")}
                      >
                        <Archive size={14} /> Archive
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="study-materials-empty">
            <BookOpen size={22} />
            <strong>No study materials yet</strong>
            <p>Uploaded resources will appear here for review.</p>
          </div>
        )}
      </section>
    </div>
  );
}
