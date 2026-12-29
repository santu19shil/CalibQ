import React from "react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { authenticatedFetch } from "./api";

export default function ResumeScreen({ onUpload }: { onUpload: (resume: { id: number; parsedData: unknown }) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFile(file);
      setError(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    if (!(["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"] as string[]).includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError("Choose a PDF or DOCX file no larger than 10 MB.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await authenticatedFetch("/api/resumes", { method: "POST", body });
      const data = await response.json() as { resume?: { id: number; parsed_data?: unknown; parsedData?: unknown }; message?: string };
      if (!response.ok || !data.resume) throw new Error(data.message ?? "Resume upload failed.");
      onUpload({ id: data.resume.id, parsedData: data.resume.parsedData ?? data.resume.parsed_data ?? null });
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Resume upload failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 py-4">
      <div className="max-w-md mx-auto space-y-3">
        <h1 className="text-xl font-semibold text-gray-900 text-center">Upload Resume</h1>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={submit} className="space-y-2">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Resume File</label>
            <input
              type="file"
              accept=".pdf, .docx"
              onChange={handleFileChange}
              className="input"
              required
            />
          </div>

          <p className="text-xs text-gray-500">Drag and drop a resume file here, or click to browse</p>

          <button disabled={loading || !file} type="submit" className="btn">
            {loading ? "Uploading..." : "Upload & Continue"}
          </button>
        </form>

        {file && (
          <p className="text-xs text-gray-500">Supported: PDF, DOCX (max 10MB)</p>
        )}
      </div>
    </main>
  );
}