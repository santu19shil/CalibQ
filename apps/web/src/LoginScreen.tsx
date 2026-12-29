import { useState } from "react";
import { login, register } from "./api";

export default function LoginScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (mode === "login") await login(email, password);
      else await register(name, email, password);
      onAuthenticated();
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3">
      <div className="max-w-1440 mx-auto px-4 sm:p-8">
        <div className="lg:grid lg:grid-cols-2 gap-8 items-center">
          {/* Left side - Branding and message */}
          <div className="lg:col-span-1">
            <span className="inline-block mb-3 text-sm font-medium tracking-widest uppercase teal-400">
              CalibQ
            </span>
            <h2 className="display-2 font-medium leading-tight text-white">Calibrate Your Quest</h2>
            <p className="body mb-6">
              AI-powered interview and candidate assessment platform.
            </p>
            <p className="caption text-gray-400">
              Transform resumes into intelligent interviews and evaluate real skills.
            </p>
          </div>

          {/* Right side - Authentication form */}
          <div className="lg:col-span-1">
            <form onSubmit={submit} className="space-y-4">
              <div>
                <img src="/calibq-logo.png" alt="CalibQ — Calibrate Your Quest" className="mb-4 h-24 w-auto object-contain" />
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
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                aria-label="Password"
                className="input"
              />

              <button disabled={loading} type="submit" className="btn btn-primary">
                {loading ? "Working..." : mode === "login" ? "Sign in" : "Register"}
              </button>

              <button
                type="button"
                onClick={() => setMode(mode === "login" ? "register" : "login")}
                className="link text-sm text-gray-600 underline"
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
