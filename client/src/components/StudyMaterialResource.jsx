import { useState } from "react";
import axios from "axios";
import { Download, ExternalLink } from "lucide-react";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export default function StudyMaterialResource({
  material,
  token,
  className,
  onError,
}) {
  const [downloading, setDownloading] = useState(false);

  async function downloadFile() {
    setDownloading(true);
    try {
      const response = await axios.get(
        `${API_BASE}/study-materials/${material._id}/download`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: "blob",
        }
      );
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = material.fileName || "study-material";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      onError?.(
        error.response?.data?.message ||
          "Unable to download this study material."
      );
    } finally {
      setDownloading(false);
    }
  }

  if (material.fileUrl) {
    return (
      <a
        className={className}
        href={material.fileUrl}
        target="_blank"
        rel="noreferrer"
      >
        Open resource <ExternalLink size={16} />
      </a>
    );
  }

  if (!material.fileName) {
    return null;
  }

  return (
    <button
      className={className}
      type="button"
      disabled={downloading || !token}
      onClick={downloadFile}
    >
      <Download size={16} />
      {downloading ? "Downloading…" : `Download ${material.fileName}`}
    </button>
  );
}
