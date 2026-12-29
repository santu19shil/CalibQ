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
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm sm:p-8">
        <div className="text-center">
          <img src="/calibq-logo.png" alt="CalibQ — Calibrate Your Quest" className="mx-auto mb-4 h-24 w-auto object-contain" />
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

        <button disabled={loading} type="submit" className="btn">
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
    </main>
  );
}
