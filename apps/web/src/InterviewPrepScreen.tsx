import React from "react";

export default function InterviewPrepScreen({
  onStartInterview,
  desiredRole,
  experienceLevel,
}: {
  onStartInterview: () => void;
  desiredRole: string;
  experienceLevel: string;
}) {
  const handleStartInterview = () => {
    onStartInterview();
  };

  return (
    <main className="max-w-md mx-auto p-4 space-y-2">
      <h2 className="text-lg font-semibold text-gray-900 text-center">
        Interview Blueprint: {desiredRole}
        <span className="text-gray-500 text-xs"> ({experienceLevel} level)</span>
      </h2>

      <div className="space-y-1">
        {/* Blueprint details can be displayed here in a future iteration */}
      </div>

      <div>
        <button onClick={handleStartInterview} className="btn w-full">
          Start Interview
        </button>
        <button onClick={() => window.history.back()}>Upload Different Resume</button>
        <button onClick={() => window.location.href = "/"}>Home</button>
      </div>
    </main>
  );
}