import { useEffect, useState } from "react";
import { authenticatedFetch, bootstrapAuth, logout, login, register } from "./api";
import { useNavigate } from "react-router-dom";
import EnvironmentCheckScreen from "./EnvironmentCheckScreen";
import InterviewPrepScreen from "./InterviewPrepScreen";
import LoginScreen from "./LoginScreen";
import ResumeScreen from "./ResumeScreen";
import VoiceInterview from "./VoiceInterview";
import LandingPage from "./LandingPage";

export default function App() {
  const navigate = useNavigate();
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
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
      navigate("/report");
    }
  };

  useEffect(() => {
    void bootstrapAuth().then((result: boolean) => { setAuthenticated(result); setAuthLoading(false); });
  }, []);

  if (authLoading) return <main className="flex min-h-screen items-center justify-center">Loading...</main>;

  // Report section content
  let reportSection = null;
  if (authenticated && view === "report" && interviewId) {
    reportSection = (
      <>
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
      </>
    );
  }

  return (
    <main className="min-h-screen">
      <nav className="border-b bg-white/20 backdrop-blur px-3 py-2 sticky top-0 z-50" style={{ background: 'rgba(255, 255, 255, 0.05)' }}>
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <span className="text-xl font-semibold text-gray-900">CalibQ</span>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            <a href="#how-it-works" className="text-sm text-gray-600 hover:text-gray-900 transition-college">How it works</a>
            <a href="#features" className="text-sm text-gray-600 hover:text-gray-900 transition-college">Features</a>
            <a href="#for-organizations" className="text-sm text-gray-600 hover:text-gray-900 transition-college">For organizations</a>
          </nav>
          <div className="flex items-center gap-3">
            <button onClick={() => void login("test@calibq.com", "password123").then(() => setAuthenticated(true))} className="btn text-sm">
              Login
            </button>
            <button onClick={() => void register("Test", "test@calibq.com", "password123")} className="btn btn-secondary text-sm">
              Sign up
            </button>
          </div>
        </div>
      </nav>

      <section className="relative flex min-h-screen overflow-hidden">
        <LandingPage
          onLogin={() => void login("test@calibq.com", "password123").then(() => setAuthenticated(true))}
          onRegister={() => void register("Test", "test@calibq.com", "password123")}
        />
      </section>

      <div className="pt-24">
        {authenticated && (
          <EnvironmentCheckScreen
            onStartInterview={() => setView("environment")}
            onRetry={() => undefined}
          />
        )}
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
    </main>
  );
}