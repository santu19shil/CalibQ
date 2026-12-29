import { useState } from "react";
import { authenticatedFetch } from "./api";

export default function InterviewPrepScreen({
  resumeId,
  onInterviewCreated,
  onBack,
}: {
  resumeId: number;
  onInterviewCreated: (interviewId: number) => void;
  onBack: () => void;
}) {
  const [desiredRole, setDesiredRole] = useState("Software Engineer");
  const [experienceLevel, setExperienceLevel] = useState("mid");
  const [blueprint, setBlueprint] = useState<{ overview?: string; questions: Array<{ category: string; prompt: string; difficulty: number; objective?: string }> } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generateBlueprint() {
    setLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch("/api/blueprint/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId, desiredRole, experienceLevel }),
      });
      const data = await response.json() as { blueprint?: typeof blueprint; message?: string };
      if (!response.ok || !data.blueprint) throw new Error(data.message ?? "Blueprint generation failed.");
      setBlueprint(data.blueprint);
    } catch (generationError) {
      setError(generationError instanceof Error ? generationError.message : "Blueprint generation failed.");
    } finally {
      setLoading(false);
    }
  }

  async function createInterview() {
    if (!blueprint) return;
    setLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch("/api/interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId, desiredRole, experienceLevel, blueprint }),
      });
      const data = await response.json() as { interview?: { id: number }; message?: string };
      if (!response.ok || !data.interview?.id) throw new Error(data.message ?? "Interview could not be created.");
      onInterviewCreated(data.interview.id);
    } catch (creationError) {
      setError(creationError instanceof Error ? creationError.message : "Interview could not be created.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-5 p-4">
      <div>
        <p className="text-sm font-medium text-primary">Interview setup</p>
        <h2 className="text-2xl font-semibold text-gray-900">Build your interview</h2>
        <p className="mt-1 text-sm text-gray-600">CalibQ will generate questions from your uploaded resume and selected role.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-gray-700">Desired role
          <input value={desiredRole} onChange={(event) => setDesiredRole(event.target.value)} className="input mt-1" required />
        </label>
        <label className="text-sm font-medium text-gray-700">Experience level
          <select value={experienceLevel} onChange={(event) => setExperienceLevel(event.target.value)} className="input mt-1">
            <option value="entry">Entry</option><option value="mid">Mid</option><option value="senior">Senior</option><option value="lead">Lead</option>
          </select>
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {blueprint ? (
        <div className="space-y-3 rounded-lg border border-gray-200 bg-white p-4">
          <h3 className="font-semibold text-gray-900">Generated blueprint</h3>
          {blueprint.overview && <p className="text-sm text-gray-600">{blueprint.overview}</p>}
          <ol className="space-y-2 text-sm text-gray-700">
            {blueprint.questions.map((question, index) => <li key={`${question.prompt}-${index}`}><span className="font-medium">{index + 1}. {question.category}</span> — {question.prompt}</li>)}
          </ol>
          <button onClick={() => void createInterview()} disabled={loading} className="btn w-full">{loading ? "Creating..." : "Continue to environment check"}</button>
        </div>
      ) : (
        <button onClick={() => void generateBlueprint()} disabled={loading || desiredRole.trim().length < 2} className="btn w-full">{loading ? "Generating blueprint..." : "Generate interview blueprint"}</button>
      )}
      <button onClick={onBack} className="link text-sm text-gray-600 underline">Upload a different resume</button>
    </main>
  );
}
