import { useState, useEffect } from "react";
import { login, register } from "./api";
import { useNavigate, useLocation } from "react-router-dom";

export default function LoginScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // On mount, determine mode from URL pathname
  useEffect(() => {
    if (location.pathname === "/signup") {
      setMode("register");
    } else {
      setMode("login");
    }
  }, [location.pathname]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === "login") await login(email, password);
      else await register(name, email, password);
      onAuthenticated();
      // Navigate to login after auth to preserve back button behavior
      navigate("/login");
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--background)] p-3 overflow-x-hidden">
      <div className="max-w-1440 mx-auto px-4 sm:p-8">
        {/* Mobile single column - full width */}
        <div className="grid md:grid-cols-2 gap-8 items-center">
          {/* Left panel - Brand / Form depending on mode */}
          <div className="col-span-1 md:col-span-1 lg:col-span-1">
            <div
              id="panel-left"
              className="lg:col-span-1 lg:p-6 lg rounded-lg lg:transition-all lg:duration-300 lg:hover:scale-105 lg:transition-[transform]"
              style={{
                transitionProperty: "transform",
              }}
            >
              {/* Brand message */}
              <span className="inline-block mb-3 text-sm font-medium tracking-widest uppercase teal-400">
                CalibQ
              </span>
              <h2 className="display-2 font-medium leading-tight text-white">
                Calibrate Your Quest
              </h2>
              <p className="body mb-6">
                AI-powered interview and candidate assessment platform.
              </p>
              <p className="caption text-gray-400">
                Transform resumes into intelligent interviews and evaluate real skills.
              </p>
            </div>

            {/* Mode switch for mobile */}
            {mode === "login" && (
              <p className="mt-4 text-sm text-gray-500">
                Don't have an account?{" "}
                <a
                  href="/signup"
                  className="underline text-primary hover:text-links"
                  aria-label="Sign up"
                >
                  Sign up
                </a>
              </p>
            )}
            {mode === "register" && (
              <p className="mt-4 text-sm text-gray-500">
                Already have an account?{" "}
                <a
                  href="/login"
                  className="underline text-primary hover:text-links"
                  aria-label="Log in"
                >
                  Log in
                </a>
              </p>
            )}
          </div>

          {/* Right panel - Authentication form */}
          <div className="col-span-1 md:col-span-1 lg:col-span-1">
            <form
              onSubmit={submit}
              className="space-y-4 p-6 rounded-lg lg:rounded-lg bg-[var(--surface)]"
            >
              <div>
                <img
                  src="/calibq-logo.png"
                  alt="CalibQ — Calibrate Your Quest"
                  className="mb-4 h-12 w-auto object-contain"
                />
                <label className="mt-2 block text-2xl font-semibold text-gray-900">
                  {mode === "login" ? "Sign in to CalibQ" : "Create your CalibQ account"}
                </label>
              </div>

              <p className="text-xs text-gray-500">Continue to your interview workspace</p>

              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}

              {mode === "register" && (
                <input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name"
                  aria-label="Name"
                  className="input"
                />
              )}

              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                aria-label="Email"
                className="input"
              />

              <input
                required
                minLength={8}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Password"
                className="input"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:text-gray-800 focus:outline-none"
                aria-label="Toggle password visibility"
              >
                {showPassword ? "🙈" : "👁️"}
              </button>

              <button
                disabled={loading}
                type="submit"
                className="btn btn-primary w-full"
              >
                {loading ? "Working..." : mode === "login" ? "Sign in" : "Register"}
              </button>

              <button
                type="button"
                onClick={() => setMode(mode === "login" ? "register" : "login")}
                className="mt-4 w-full text-sm text-gray-600 underline"
              >
                {mode === "login" ? "Create an account" : "Use an existing account"}
              </button>
            </form>
          </div>
        </div>

        {/* Desktop two-panel layout only (lg+) - panels swap sides */}
        <div className="hidden lg:block lg:w-1/2 lg:h-screen lg:flex lg:flex-col lg:items-start lg:justify-center">
          {/* Left panel - Brand message (when on login route) or form (when on signup route) */}
          <div
            id="desktop-panel-left"
            className="lg:col-span-1 lg:p-6 lg:rounded-lg lg:bg-[var(--surface)] lg:transition-all lg:duration-300 lg:hover:scale-105 lg:transition-[transform]"
            style={{
              transitionProperty: "transform",
            }}
          >
            {/* Show brand message when in login mode */}
            {mode === "login" && (
              <div>
                <span className="inline-block mb-3 text-sm font-medium tracking-widest uppercase teal-400">
                  CalibQ
                </span>
                <h2 className="display-2 font-medium leading-tight text-white">
                  Calibrate Your Quest
                </h2>
                <p className="body mb-6">
                  AI-powered interview and candidate assessment platform.
                </p>
                <p className="caption text-gray-400">
                  Transform resumes into intelligent interviews and evaluate real skills.
                </p>
              </div>
            )}
            {/* Show form when in register mode */}
            {mode === "register" && (
              <form
                className="space-y-4 p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  // Navigate to signup route
                  navigate("/signup");
                }}
              >
                <input
                  required
                  minLength={2}
                  placeholder="Name"
                  aria-label="Name"
                  className="input"
                />
                <input
                  required
                  type="email"
                  placeholder="Email"
                  aria-label="Email"
                  className="input"
                />
                <input
                  required
                  minLength={8}
                  type="password"
                  placeholder="Password"
                  aria-label="Password"
                  className="input"
                />
                <button
                  type="submit"
                  className="btn btn-primary w-full"
                >
                  Register
                </button>
              </form>
            )}
          </div>

          {/* Right panel - Always the auth form */}
          <div
            id="desktop-panel-right"
            className="lg:col-span-1 lg:p-6 lg:rounded-lg lg:bg-[var(--surface)] lg:transition-all lg:duration-300 lg:hover:scale-105 lg:transition-[transform]"
            style={{
              transitionProperty: "transform",
            }}
          >
            <form
              onSubmit={submit}
              className="space-y-4 p-6 rounded-lg lg:rounded-lg bg-[var(--surface)]"
            >
              <div>
                <img
                  src="/calibq-logo.png"
                  alt="CalibQ — Calibrate Your Quest"
                  className="mb-4 h-12 w-auto object-contain"
                />
                <label className="mt-2 block text-2xl font-semibold text-gray-900">
                  {mode === "login" ? "Sign in to CalibQ" : "Create your CalibQ account"}
                </label>
              </div>

              <p className="text-xs text-gray-500">Continue to your interview workspace</p>

              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}

              {mode === "register" && (
                <input
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name"
                  aria-label="Name"
                  className="input"
                />
              )}

              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                aria-label="Email"
                className="input"
              />

              <input
                required
                minLength={8}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Password"
                className="input"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:text-gray-800 focus:outline-none"
                aria-label="Toggle password visibility"
              >
                {showPassword ? "🙈" : "👁️"}
              </button>

              <button
                disabled={loading}
                type="submit"
                className="btn btn-primary w-full"
              >
                {loading ? "Working..." : mode === "login" ? "Sign in" : "Register"}
              </button>

              <button
                type="button"
                onClick={() => setMode(mode === "login" ? "register" : "login")}
                className="mt-4 w-full text-sm text-gray-600 underline"
              >
                {mode === "login" ? "Create an account" : "Use an existing account"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}