import React from "react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

export default function ResumeScreen() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFile(file);
      setError(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white rounded-xl p-8 max-w-md m-auto shadow-md">
        <h2 className="text-2xl font-bold mb-6 text-gray-900 text-center">
          Upload Resume
        </h2>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-100 text-red-800 text-center">
            {error}
          </div>
        )}

        <form>
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Resume File
            </label>
            <input
              type="file"
              accept=".pdf, .docx"
              onChange={handleFileChange}
              className="w-full rounded border gray-300 focus:ring-blue-500 focus:border-blue-500 text-sm shadow-sm dark:bg-gray-700 dark:text-gray-200"
              required
            />
          </div>

          <p className="text-sm text-gray-500">
            Drag and drop a resume file here, or click to browse
          </p>

          <button type="submit" className="mt-4 w-full py-2 bg-primary text-white">
            Upload & Continue
          </button>
        </form>

        {file && (
          <p className="mt-4 text-sm text-gray-500">
            Supported: PDF, DOCX (max 10MB)
          </p>
        )}
      </div>
    </div>
  );
}