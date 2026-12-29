import { useEffect, useState } from "react";
import { authenticatedFetch, bootstrapAuth, logout } from "./api";
import EnvironmentCheckScreen from "./EnvironmentCheckScreen";
import InterviewPrepScreen from "./InterviewPrepScreen";
import LoginScreen from "./LoginScreen";
import ResumeScreen from "./ResumeScreen";
import VoiceInterview from "./VoiceInterview";
import LandingPage from "./LandingPage";

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [view, setView] = useState<"resume" | "prep" | "environment" | "interview" | "report">("resume");
  const [resume, setResume] = useState<{ id: number; parsedData: unknown } | null>(null);
  const [interviewId, setInterviewId] = useState<number | null>(null);
  const [report, setReport] = useState<unknown | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const handleInterviewEnd = async () => {
    if (!interviewId) return;
    setReportLoading(true);
    setReportError(null);
    try {
      const response = await authenticatedFetch(`/api/interviews/${interviewId}/report`);
      const data = await response.json() as { report?: unknown; message?: string };
      if (response.status === 404) setReport(null);
      else if (!response.ok) throw new Error(data.message ?? "Assessment report could not be loaded.");
      else setReport(data.report ?? null);
    } catch (loadError) {
      setReportError(loadError instanceof Error ? loadError.message : "Assessment report could not be loaded.");
    } finally {
      setReportLoading(false);
      setView("report");
    }
  };

  useEffect(() => {
    void bootstrapAuth().then((result: boolean) => { setAuthenticated(result); setAuthLoading(false); });
  }, []);

  if (authLoading) return <main className="flex min-h-screen items-center justify-center">Loading...</main>;

  if (!authenticated) {
    return showAuth ? (
      <LoginScreen onAuthenticated={() => { setAuthenticated(true); setShowAuth(false); }} />
    ) : (
      <LandingPage onLogin={() => setShowAuth(true)} onRegister={() => setShowAuth(true)} />
    );
  }

  // Report section content
  let reportSection = null;
  if (authenticated && view === "report" && interviewId) {
    reportSection = (
      <main className="min-h-screen bg-gray-50 p-3">
        <section className="bg-white p-3">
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
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen main-content">
      {/* Fixed navbar - glassmorphism */}
      <nav className="navbar glass">
        <div className="container">
          <div className="flex items-center justify-between">
            <img src="/calibq-logo.png" alt="CalibQ — Calibrate Your Quest" className="h-10 w-auto object-contain" />
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => void logout().then(() => setAuthenticated(false))} className="text-sm text-gray-200 underline">
              Log out
            </button>
          </div>
        </div>
      </nav>

      {/* Authenticated application */}
      {authenticated && (
        <div className="pt-20">
          {view === "resume" && <ResumeScreen onUpload={(value) => { setResume(value); setView("prep"); }} />}
          {view === "prep" && resume && (
            <InterviewPrepScreen
              resumeId={resume.id}
              onInterviewCreated={(id) => { setInterviewId(id); setView("environment"); }}
              onBack={() => setView("resume")}
            />
          )}
          {view === "environment" && interviewId && (
            <EnvironmentCheckScreen
              onStartInterview={() => setView("interview")}
              onRetry={() => undefined}
            />
          )}
          {view === "interview" && interviewId && <VoiceInterview interviewId={interviewId} onInterviewEnd={() => void handleInterviewEnd()} />}
          {reportSection}
        </div>
      )}
    </main>
  );
}
