import { useEffect, useState } from "react";
import { authenticatedFetch, bootstrapAuth, logout } from "./api";
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from "react-router-dom";
import EnvironmentCheckScreen from "./EnvironmentCheckScreen";
import InterviewPrepScreen from "./InterviewPrepScreen";
import LoginScreen from "./LoginScreen";
import ResumeScreen from "./ResumeScreen";
import VoiceInterview from "./VoiceInterview";
import LandingPage from "./LandingPage";

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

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

  // When user becomes authenticated, navigate to dashboard
  useEffect(() => {
    if (authenticated) {
      navigate("/dashboard");
    }
  }, [authenticated, navigate]);

  return (
    <BrowserRouter>
      <main className="min-h-screen main-content">
        {/* Fixed navbar - glassmorphism */}
        <nav className="navbar glass">
          <div className="container">
            <div className="flex items-center justify-between">
              <a href="/dashboard" className="text-xl font-semibold text-white">
                CalibQ
              </a>
              <div className="flex items-center gap-3">
                {authenticated ? (
                  <>
                    <button onClick={() => void logout().then(() => setAuthenticated(false))} className="text-sm text-gray-200 underline">
                      Log out
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => navigate("/login")} className="btn btn-sm">
                      Login
                    </button>
                    <button onClick={() => navigate("/signup")} className="btn btn-secondary btn-sm">
                      Sign up
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </nav>

        <Routes>
          <Route path="/" element={<LandingPage onLogin={() => navigate("/login")} onRegister={() => navigate("/signup")} />} />
          <Route path="/login" element={<LoginScreen onAuthenticated={() => { setAuthenticated(true); navigate("/dashboard"); }} />} />
          <Route path="/signup" element={<LoginScreen onAuthenticated={() => { setAuthenticated(true); navigate("/dashboard"); }} />} />
          <Route path="/dashboard" element={<>Authenticated content</>} />
          <Route path="/interview" element={<>Interview content</>} />
          <Route path="/report" element={<>Report content</>} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}