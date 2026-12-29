import { useEffect, useState } from "react";
import VoiceCapture from "./VoiceCapture";
import { authenticatedFetch } from "./api";

type Question = { id: number; position: number; category: string; prompt: string; difficulty: number };

export default function VoiceInterview({ interviewId, onInterviewEnd }: { interviewId: number; onInterviewEnd?: () => void }) {
  const [question, setQuestion] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [capturedBytes, setCapturedBytes] = useState(0);

  async function loadQuestion() {
    setLoading(true);
    setError(null);
    const startResponse = await authenticatedFetch(`/api/interviews/${interviewId}/start`, { method: "POST" });
    if (!startResponse.ok && startResponse.status !== 409) {
      const startData = await startResponse.json() as { message?: string };
      throw new Error(startData.message ?? "Interview could not be started.");
    }
    const response = await authenticatedFetch(`/api/interviews/${interviewId}/current-question`);
    const data = await response.json() as { question?: Question; message?: string };
    if (response.status === 404) { await complete(); return; }
    if (!response.ok || !data.question) throw new Error(data.message ?? "Question could not be loaded.");
    setQuestion(data.question);
    setAnswer("");
    setLoading(false);
  }

  useEffect(() => { void loadQuestion().catch((loadError) => { setError(loadError instanceof Error ? loadError.message : "Question could not be loaded."); setLoading(false); }); }, [interviewId]);

  async function submitAnswer() {
    if (!question || !answer.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const response = await authenticatedFetch(`/api/interviews/${interviewId}/questions/${question.id}/answer`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answerText: answer }) });
      const data = await response.json() as { message?: string };
      if (!response.ok) throw new Error(data.message ?? "Answer could not be saved.");
      await loadQuestion();
    } catch (submitError) { setError(submitError instanceof Error ? submitError.message : "Answer could not be saved."); }
    finally { setSubmitting(false); }
  }

  async function complete() {
    const response = await authenticatedFetch(`/api/interviews/${interviewId}/complete`, { method: "POST" });
    const data = await response.json() as { message?: string };
    if (!response.ok) { setError(data.message ?? "Interview cannot be completed yet."); return; }
    onInterviewEnd?.();
  }

  return (
    <main className="min-h-screen bg-gray-50 p-3">
      <section className="bg-white p-3">
        <h1 className="text-sm font-semibold text-gray-900">Interview</h1>

        {error && <p role="alert" className="text-sm text-red-700 mb-2">{error}</p>}

        {loading ? (
          <p>Loading question...</p>
        ) : question ? (
          <>
            <p className="text-xs text-gray-500 mb-1">{question.category} · difficulty {question.difficulty}</p>
            <h2 className="text-lg font-medium text-gray-900 mb-3">{question.prompt}</h2>
            <textarea
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              className="w-full rounded border border-gray-300 p-2 text-sm text-gray-900"
              placeholder="Write your answer"
            />
            <div className="mt-2 flex gap-2">
              <button
                disabled={submitting || !answer.trim()}
                onClick={() => void submitAnswer()}
                className="btn"
              >
                {submitting ? "Saving..." : "Submit answer"}
              </button>
              <button
                onClick={() => void complete()}
                className="btn"
              >
                Complete
              </button>
            </div>
          </>
        ) : (
          <p className="text-sm text-gray-500">No unanswered question remains.</p>
        )}

        <VoiceCapture
          onAudioChunk={(chunk) => setCapturedBytes((current) => current + chunk.byteLength)}
          onStateChange={() => undefined}
          onError={(captureError) => setError(captureError.message)}
        />
        <p className="text-xs text-gray-500">Microphone capture is local only; submit a written answer to persist it. Captured bytes: {capturedBytes}</p>
      </section>
    </main>
  );
}
