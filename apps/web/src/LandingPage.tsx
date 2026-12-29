import { useState, useEffect } from "react";
import { authenticatedFetch, setAccessToken, bootstrapAuth } from "./api";
import { useNavigate } from "react-router-dom";

export interface EnvironmentCheckResult {
  id: string;
  name: string;
  status: "pending" | "passed" | "failed";
  description: string;
}

const ENVIRONMENT_CHECKS: EnvironmentCheckResult[] = [
  { id: "camera", name: "Camera", status: "pending", description: "Camera connection" },
  { id: "microphone", name: "Microphone", status: "pending", description: "Microphone input" },
  { id: "speaker", name: "Speaker", status: "pending", description: "Speaker output" },
  { id: "internet", name: "Internet", status: "pending", description: "Internet connectivity" },
];

const DEFAULT_ESSENTIAL = ["camera", "microphone", "speaker", "internet"];

interface LandingPageProps {
  onLogin: () => void;
  onRegister: () => void;
}

export default function LandingPage({ onLogin, onRegister }: LandingPageProps) {
  const [checks, setChecks] = useState<EnvironmentCheckResult[]>(ENVIRONMENT_CHECKS);
  const [canStart, setCanStart] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const navigate = useNavigate();

  // Check auth status
  useEffect(() => {
    void bootstrapAuth().then((result: boolean) => {
      if (result) {
        navigate("/interview");
      }
    });
  }, [navigate]);

  const handleLogin = async (email: string, password: string) => {
    try {
      await authenticatedFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });
      setAccessToken(await authenticatedFetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
      }).then((r) => r.json()).then((d) => d.accessToken ?? null));
      onLogin();
    } catch (e) {
      console.error("Login failed:", e);
    }
  };

  const handleRegister = async (name: string, email: string, password: string) => {
    try {
      await authenticatedFetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, email, password }),
      });
      setAccessToken(await authenticatedFetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
      }).then((r) => r.json()).then((d) => d.accessToken ?? null));
      onRegister();
    } catch (e) {
      console.error("Register failed:", e);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] overflow-x-hidden">
      {/* Navy background gradient */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-teal-500/5 rounded-full blur-3xl animate-float2" />
        <svg className="absolute inset-0 fill-none opacity-50" viewBox="0 0 1440 320">
          <path
            fill="#1a5eff"
            fillOpacity="0.1"
            d="M0,96 C48,96 96,128 144,129 C192,130 240,96 288,85 C336,74 384,64 432,73 C480,82 528,112 576,112 C624,112 672,80 720,53 C768,26 816,24 864,45 C912,66 1008,96 1056,96 C1104,66 1152,32 C1200,0 1248,0 1296,0 C1344,0 1392,32 1440,64 L1440,320L0,320L0,96Z"
          />
        </svg>
      </div>

      {/* Hero Section */}
      <section className="relative pt-20 pb-20">
        <div className="max-w-7xl mx-auto px-4 grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Column - Headline */}
          <div className="relative z-10">
            <span
              className="inline-block mb-4 text-sm font-medium tracking-widest uppercase teal-400"
            >
              AI-POWERED INTERVIEW AND CANDIDATE ASSESSMENT
            </span>

            <h1 className="mt-6 text-5xl lg:text-6xl xl:text-7xl font-medium leading-tight text-white tracking-tight">
              Go Beyond Interviews.<br />
              Discover Real Potential.
            </h1>

            <p className="mt-6 text-lg text-gray-300 leading-relaxed max-w-xl">
              CalibQ transforms resumes into intelligent interviews, challenges candidate claims and evaluates real skills through adaptive, evidence-driven assessment.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <button
                className="flex items-center gap-2 px-6 py-3 bg-white text-black font-medium rounded-lg hover:bg-gray-100 transition-college"
                onClick={() => setShowLoginModal(true)}
              >
                Start Your Interview
              </button>
              <a
                href="#how-it-works"
                className="flex items-center gap-2 px-6 py-3 border-2 border-white/20 rounded-lg text-white hover:border-white/30 transition-college"
              >
                Explore CalibQ
              </a>
            </div>
          </div>

          {/* Right Column - Interviewer Portrait */}
          <div className="relative z-10">
            <div className="relative aspect-square w-full max-w-md mx-auto rounded-2xl overflow-hidden shadow-2xl" style={{ boxShadow: '0 25px 50px -12px rgba(26, 94, 255, 0.3)' }}>
              {/* Interviewer frame */}
              <div className="absolute -inset-2 bg-black/50 rounded-3xl opacity-0 transition-opacity duration-500 hover:opacity-100">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-600 to-blue-900" />
              </div>

              {/* Interviewer portrait - using an abstract representation */}
              <div className="relative h-64 w-full bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center">
                <div className="absolute -top-2 -left-2 w-16 h-16 bg-white/10 rounded-full border2 border-white/5 flex items-center justify-center text-xs font-medium text-white">
                  AV
                </div>
                <div className="absolute -bottom-2 -right-2 w-12 h-12 bg-white/10 rounded-full border2 border-white/5" />
              </div>

              {/* Floating interface elements */}
              <div className="absolute -inset-6 bg-black/30 rounded-xl opacity-60" />
            </div>

            {/* Floating preview cards */}
            <div className="mt-6 grid grid-cols-2 gap-4">
              {/* Resume intelligence preview */}
              <div
                className="relative p-4 bg-gray-900/50 rounded-xl border border-gray-800/20 transition-all hover:border-blue-500/30"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-blue-400" viewBox="0 0 24 24">
                      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">Resume analysis complete.</p>
                    <p className="text-xs text-gray-400">2,487 words parsed</p>
                  </div>
                </div>
              </div>

              {/* Interview activity preview */}
              <div
                className="relative p-4 bg-gray-900/50 rounded-xl border border-gray-800/20 transition-all hover:border-blue-500/30"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded bg-teal-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-teal-400" viewBox="0 0 24 24">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">Adaptive follow-up</p>
                    <p className="text-xs text-gray-400">Question generated from answer</p>
                  </div>
                </div>
              </div>

              {/* Assessment preview */}
              <div
                className="relative p-4 bg-gray-900/50 rounded-xl border border-gray-800/20 transition-all hover:border-blue-500/30"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-purple-400" viewBox="0 0 24 24">
                      <path d="M12 2L2 7l10 5 10-5-10-5z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">Assessment preview</p>
                    <p className="text-xs text-gray-400">Technical reasoning, communication, problem solving</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-24 bg-gray-950">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-12">
            <span className="inline-block mb-4 text-sm font-medium tracking-widest uppercase teal-400">
              How CalibQ Works
            </span>
            <h2 className="text-4xl lg:text-5xl font-medium leading-tight text-white">
              Your Interview Journey
            </h2>
          </div>

          <div className="grid md:grid-cols-4 gap-6">
            {/* Journey step 01 */}
            <div className="relative flex flex-col items-center py-8 px-6 rounded-2xl bg-gray-900/50 border border-gray-800/20 transition-all hover:border-blue-500/30">
              <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 text-2xl mb-4">
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path d="M2 4h16c.5 0 1 .2 1.1.5l3 16a2 2 0 0 1-2 1.8h-13a2 2 0 0 1-2-1.8l3-16a2 2 0 0 1 1.9-.5zM2 4a2 2 0 0 1 2-2h2.6l-.2-2.3L2 4zM2 12l4-4h8l4 4V12zm10.3-4.2l-2.8 5.6L6 21l8-6 2.3-4.6zm6.6 9.6l4.4-8.8L18 9l-3.3 6.6z" />
                </svg>
              </div>
              <p className="text-center text-sm font-medium text-white">Upload Resume</p>
              <p className="text-xs text-gray-400 mt-1">PDF or DOCX, max 10MB</p>
            </div>

            {/* Journey step 02 */}
            <div className="relative flex flex-col items-center py-8 px-6 rounded-2xl bg-gray-900/50 border border-gray-800/20 transition-all hover:border-blue-500/30">
              <div className="w-12 h-12 rounded-full bg-teal-500/20 flex items-center justify-center text-teal-400 text-2xl mb-4">
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </div>
              <p className="text-center text-sm font-medium text-white">Select Target Role</p>
              <p className="text-xs text-gray-400 mt-1">Engineer, Manager, Lead</p>
            </div>

            {/* Journey step 03 */}
            <div className="relative flex flex-col items-center py-8 px-6 rounded-2xl bg-gray-900/50 border border-gray-800/20 transition-all hover:border-blue-500/30">
              <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-2xl mb-4">
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                </svg>
              </div>
              <p className="text-center text-sm font-medium text-white">Complete Adaptive Interview</p>
              <p className="text-xs text-gray-400 mt-1">8-12 intelligent questions</p>
            </div>

            {/* Journey step 04 */}
            <div className="relative flex flex-col items-center py-8 px-6 rounded-2xl bg-gray-900/50 border border-gray-800/20 transition-all hover:border-blue-500/30">
              <div className="w-12 h-12 rounded-full from-green-500/20 to-green-600/20 flex items-center justify-center text-green-400 text-2xl mb-4">
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v8c0 6 8 10 8 10z" />
                </svg>
              </div>
              <p className="text-center text-sm font-medium text-white">Receive Assessment Report</p>
              <p className="text-xs text-gray-400 mt-1">Technical + behavioral scores</p>
            </div>
          </div>
        </div>
      </section>

      {/* Product Differentiation Section */}
      <section id="features" className="py-24 bg-gray-900">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="inline-block mb-4 text-sm font-medium tracking-widest uppercase teal-400">
                Why CalibQ
              </span>
              <h2 className="text-4xl lg:text-5xl font-medium leading-tight text-white">
                Three Ways We Differ
              </h2>
              <p className="mt-6 text-lg text-gray-300 leading-relaxed">
                Most interview platforms only evaluate what candidates say. CalibQ goes deeper.
              </p>
            </div>

            <div className="space-y-6">
              {/* Differentiator 1: Resume Claim Verification */}
              <div
                className="relative p-6 bg-gray-900/50 rounded-2xl border border-gray-800/20 transition-all hover:border-blue-500/30"
              >
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 text-xl mb-4">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM12 20c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" />
                  </svg>
                </div>
                <h3 className="text-xl font-medium text-white mb-2">Resume Claim Verification</h3>
                <p className="text-gray-400 text-sm">
                  Interview questions challenge the experience and skills candidates list on their resumes. Adaptive follow-ups probe inconsistencies and verify demonstrated knowledge.
                </p>
              </div>

              {/* Differentiator 2: Adaptive Evidence-Driven Interviews */}
              <div
                className="relative p-6 bg-gray-900/50 rounded-2xl border border-gray-800/20 transition-all hover:border-blue-500/30"
              >
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-teal-500/20 flex items-center justify-center text-teal-400 text-xl mb-4">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </div>
                <h3 className="text-xl font-medium text-white mb-2">Adaptive Evidence-Driven Interviews</h3>
                <p className="text-gray-400 text-sm">
                  Follow-up questions explore the candidate's actual answers and demonstrated knowledge. Each response shapes the next question depth and focus.
                </p>
              </div>

              {/* Differentiator 3: Evidence-Linked Assessment */}
              <div
                className="relative p-6 bg-gray-900/50 rounded-2xl border border-gray-800/20 transition-all hover:border-blue-500/30"
              >
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400 text-xl mb-4">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  </svg>
                </div>
                <h3 className="text-xl font-medium text-white mb-2">Evidence-Linked Assessment</h3>
                <p className="text-gray-400 text-sm">
                  Evaluation connects scores to candidate responses and assessment criteria. Every technical and behavioral score traces back to specific answers.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* For Organizations Section */}
      <section id="for-organizations" className="py-24 bg-gray-950">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="inline-block mb-4 text-sm font-medium tracking-widest uppercase teal-400">
                For Organizations
              </span>
              <h2 className="text-4xl lg:text-5xl font-medium leading-tight text-white">
                Streamline Your Hiring Process
              </h2>
              <p className="mt-6 text-lg text-gray-300 leading-relaxed">
                CalibQ helps organizations evaluate candidates beyond prepared answers, reducing hiring bias and improving candidate quality.
              </p>
            </div>

            <div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-base font-medium text-white">Large enterprises</p>
                  <p className="mt-1 text-gray-400">API integration, single sign-on</p>
                </div>
                <div>
                  <p className="text-base font-medium text-white">Fast-growing teams</p>
                  <p className="mt-1 text-gray-400">Quick setup, scalable pricing</p>
                </div>
              </div>
              <button
                className="mt-6 w-full flex items-center justify-center px-6 py-3 bg-white text-black font-medium rounded-lg hover:bg-gray-100 transition-college"
              >
                Contact Sales
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Product Showcase Section */}
      <section id="showcase" className="py-24 bg-gray-900">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-12">
            <span className="inline-block mb-4 text-sm font-medium tracking-widest uppercase teal-400">
              Product Interface
            </span>
            <h2 className="text-4xl lg:text-5xl font-medium leading-tight text-white">
              CalibQ at a Glance
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Resume Analysis */}
            <div className="group bg-gray-900/50 rounded-2xl border border-gray-800/20 overflow-hidden transition-all hover:border-blue-500/30">
              <div className="h-48 bg-gradient-to-b from-gray-800 to-gray-900 flex items-center justify-center text-gray-400 text-sm">
                <svg className="w-6 h-6 mx-2 opacity-0 group-hover:opacity-100 transition-opacity" viewBox="0 0 24 24">
                  <path d="M3 3v2h6V3H3zm2 2h4v2H5v-2zm0 4h4v2H5v-2zm0 4h4v2H5v-2zm8-6v2h2v-2h-2zm4 8v2h6v-2h-6zm4-8h2v2h-2v-2zm-8 8h2v2H9v-2zm0 4h2v2H9v-2zm4-8h2v2h-2V8zm4 8v2h6v-2h-6zm4-16l2.29 2.29a1 1 0 0 1 0 1.41l-2.29 2.29a1 1 0 0 1-1.41 0L17 2h2.01l.71 1.71.71-1.71h-2.01l-3.15 3.15-1.88-1.88l3.15-3.15zM7 23l5-5 .62.54L3.3 16.09 1 21.72l5.06.76H7z" />
                </svg>
                Resume Analysis
              </div>
              <div className="p-4">
                <p className="font-medium text-white">Upload and parse resumes</p>
                <p className="text-xs text-gray-400">PDF & DOCX support</p>
              </div>
            </div>

            {/* Interview Prep */}
            <div className="group bg-gray-900/50 rounded-2xl border border-gray-800/20 overflow-hidden transition-all hover:border-blue-500/30">
              <div className="h-48 bg-gradient-to-b from-gray-800 to-gray-900 flex items-center justify-center text-gray-400 text-sm">
                <svg className="w-6 h-6 mx-2 opacity-0 group-hover:opacity-100 transition-opacity" viewBox="0 0 24 24">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Interview Prep
              </div>
              <div className="p-4">
                <p className="font-medium text-white">Generate blueprints from resumes</p>
                <p className="text-xs text-gray-400">AI-powered questions</p>
              </div>
            </div>

            {/* Assessment Report */}
            <div className="group bg-gray-900/50 rounded-2xl border border-gray-800/20 overflow-hidden transition-all hover:border-blue-500/30">
              <div className="h-48 bg-gradient-to-b from-gray-800 to-gray-900 flex items-center justify-center text-gray-400 text-sm">
                <svg className="w-6 h-6 mx-2 opacity-0 group-hover:opacity-100 transition-opacity" viewBox="0 0 24 24">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v8c0 6 8 10 8 10z" />
                </svg>
                Assessment Report
              </div>
              <div className="p-4">
                <p className="font-medium text-white">Technical + behavioral scores</p>
                <p className="text-xs text-gray-400">Evidence-linked</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section id="cta" className="py-24 bg-gradient-to-b from-blue-900 via-blue-800 to-blue-950">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center">
            <span className="inline-block mb-4 text-sm font-medium tracking-widest uppercase teal-400">
              Get Started
            </span>
            <h2 className="text-4xl lg:text-5xl font-medium leading-tight text-white">
              Make Every Interview Count
            </h2>
            <p className="mt-6 text-lg text-gray-300 leading-relaxed">
              Evaluate beyond prepared answers. Discover the knowledge, reasoning and potential behind every candidate.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                className="flex items-center gap-2 px-6 py-3 bg-white text-black font-medium rounded-lg hover:bg-gray-100 transition-college"
                onClick={() => setShowLoginModal(true)}
              >
                Get Started
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="footer" className="py-12 bg-gray-950">
        <div className="max-w-7xl mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8 mb-12">
            <div>
              <span className="text-2xl font-semibold text-white">CalibQ</span>
              <p className="mt-4 text-gray-400 text-sm">
                Calibrate Your Quest — AI-powered interview and candidate assessment platform.
              </p>
            </div>

            <div>
              <p className="text-gray-400 font-medium text-sm">Product</p>
              <ul className="mt-2 space-y-2">
                <li><a href="#how-it-works" className="hover:text-white transition-college">How it works</a></li>
                <li><a href="#features" className="hover:text-white transition-college">Features</a></li>
                <li><a href="#for-organizations" className="hover:text-white transition-college">For organizations</a></li>
              </ul>
            </div>

            <div>
              <p className="text-gray-400 font-medium text-sm">Company</p>
              <ul className="mt-2 space-y-2">
                <li><a href="#" className="hover:text-white transition-college">About</a></li>
                <li><a href="#" className="hover:text-white transition-college">Contact</a></li>
              </ul>
            </div>

            <div>
              <p className="text-gray-400 font-medium text-sm">Legal</p>
              <ul className="mt-2 space-y-2">
                <li><a href="#" className="hover:text-white transition-college">Privacy</a></li>
                <li><a href="#" className="hover:text-white transition-college">Terms</a></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800/20 pt-8 text-center">
            <p className="text-xs text-gray-500">
              © 2026 CalibQ. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}