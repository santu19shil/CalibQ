import { useEffect, useState } from "react";
import { logout, bootstrapAuth } from "./api";
import EnvironmentCheckScreen from "./EnvironmentCheckScreen";
import LoginScreen from "./LoginScreen";
import ResumeScreen from "./ResumeScreen";
import VoiceInterview from "./VoiceInterview";

export default function App() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [view, setView] = useState<"resume" | "interview" | "report">("resume");
  const [resume, setResume] = useState<{ id: number; parsedData: unknown } | null>(null);
  const [interviewId, setInterviewId] = useState<number | null>(null);
  const [report, setReport] = useState<unknown | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  // Resume view
  if (view === "resume") return shell(<ResumeScreen onUpload={(value) => { setResume(value); setView("interview"); }} />);

  // Interview view
  if (view === "interview" && interviewId) return shell(<VoiceInterview interviewId={interviewId} onInterviewEnd={() => setView("report")} />);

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
          <div className="max-w-sm mx-auto p-3 space-y-2">
            <h1 className="text-lg font-semibold text-gray-900">Interview complete</h1>
            {report ? (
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