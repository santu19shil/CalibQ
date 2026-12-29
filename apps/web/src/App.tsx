import { useEffect, useState } from "react";
import { authenticatedFetch, bootstrapAuth, logout } from "./api";
import EnvironmentCheckScreen from "./EnvironmentCheckScreen";
import InterviewPrepScreen from "./InterviewPrepScreen";
import LoginScreen from "./LoginScreen";
import ResumeScreen from "./ResumeScreen";
import VoiceInterview from "./VoiceInterview";

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [view, setView] = useState<"resume" | "prep" | "environment" | "interview" | "report">("resume");
  const [resume, setResume] = useState<{ id: number; parsedData: unknown } | null>(null);
  const [interviewId, setInterviewId] = useState<number | null>(null);
  const [report, setReport] = useState<unknown | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  useEffect(() => {
    void bootstrapAuth().then((result: boolean) => { setAuthenticated(result); setAuthLoading(false); });
  }, []);

  if (authLoading) return <main className="flex min-h-screen items-center justify-center">Loading...</main>;
  if (!authenticated) return <LoginScreen onAuthenticated={() => setAuthenticated(true)} />;

  const shell = (content: React.ReactNode) => (
    <main className="min-h-screen bg-gray-50">
      <header className="flex items-center justify-between border-b bg-white px-3 py-2">
        <span className="font-semibold text-gray-900">CalibQ</span>
        <button
          onClick={() => void logout().then(() => setAuthenticated(false))}
          className="text-xs text-gray-600 underline"
        >
          Log out
        </button>
      </header>
      <div className="p-3">{content}</div>
    </main>
  );

  const handleInterviewEnd = async () => {
    if (!interviewId) return;
    setReportLoading(true);
    setReportError(null);
    try {
      const response = await authenticatedFetch(`/api/interviews/${interviewId}/report`);
      const data = await response.json() as { report?: unknown; message?: string };
      if (response.status === 404) {
        setReport(null);
      } else if (!response.ok) {
        throw new Error(data.message ?? "Assessment report could not be loaded.");
      } else {
        setReport(data.report ?? null);
      }
    } catch (loadError) {
      setReportError(loadError instanceof Error ? loadError.message : "Assessment report could not be loaded.");
    } finally {
      setReportLoading(false);
      setView("report");
    }
  };

  if (view === "resume") {
    return shell(<ResumeScreen onUpload={(value) => { setResume(value); setView("prep"); }} />);
  }

  if (view === "prep" && resume) {
    return shell(
      <InterviewPrepScreen
        resumeId={resume.id}
        onInterviewCreated={(id) => { setInterviewId(id); setView("environment"); }}
        onBack={() => setView("resume")}
      />
    );
  }

  if (view === "environment" && interviewId) {
    return shell(<EnvironmentCheckScreen onStartInterview={() => setView("interview")} onRetry={() => undefined} />);
  }

  // Interview view
  if (view === "interview" && interviewId) return shell(<VoiceInterview interviewId={interviewId} onInterviewEnd={() => void handleInterviewEnd()} />);

  // Report view
  if (view === "report" && interviewId) {
    return (
      <main className="min-h-screen bg-gray-50">
        <header className="flex items-center justify-between border-b bg-white px-3 py-2">
          <span className="font-semibold text-gray-900">CalibQ</span>
          <button
            onClick={() => void logout().then(() => setAuthenticated(false))}
            className="text-xs text-gray-600 underline"
          >
            Log out
          </button>
        </header>
        <div className="p-3">
          <div className="mx-auto max-w-2xl space-y-4 p-4">
            <h1 className="text-lg font-semibold text-gray-900">Interview complete</h1>
            {reportLoading ? (
              <p className="text-gray-500">Loading your assessment...</p>
            ) : reportError ? (
              <p role="alert" className="text-red-700">{reportError}</p>
            ) : report ? (
              <pre className="max-h-60 overflow-auto rounded bg-gray-50 p-2 text-xs">{JSON.stringify(report, null, 2)}</pre>
            ) : (
              <p className="text-gray-500">Your assessment report is not available yet.</p>
            )}
            <button onClick={() => setView("resume")} className="btn w-full">
              Start another interview
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Default - show resume screen
  return shell(<ResumeScreen onUpload={(value) => { setResume(value); setView("interview"); }} />);
}
