import React, { useCallback, useState } from "react";
import { apiUrl } from "./api";

export interface TaskWorkspaceProps {
  taskId: string;
  taskType: string;
  onComplete: (result: unknown) => void;
  onClose: () => void;
  candidateId: string;
}

type ExecutionResult = { status: "success" | "error"; output: string };

export default function TaskWorkspace({ taskId, taskType, onComplete, onClose, candidateId }: TaskWorkspaceProps) {
  const [code, setCode] = useState("");
  const [language, setLanguage] = useState<"javascript" | "python" | "typescript">("javascript");
  const [isRunning, setIsRunning] = useState(false);
  const [executionResult, setExecutionResult] = useState<ExecutionResult | null>(null);

  const executeCode = useCallback(async () => {
    setIsRunning(true);
    setExecutionResult(null);
    try {
      const response = await fetch(apiUrl("/api/task/execute"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, candidateId, code, language }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Code execution is unavailable");
      setExecutionResult({ status: "success", output: data.output || "" });
    } catch (error) {
      setExecutionResult({ status: "error", output: error instanceof Error ? error.message : "Code execution failed" });
    } finally {
      setIsRunning(false);
    }
  }, [candidateId, code, language, taskId]);

  const submit = () => onComplete({ taskId, taskType, candidateId, code, language, executionResult });

  return (
    <section className="space-y-4 rounded-xl bg-white p-6 shadow-md">
      <div>
        <h2 className="text-xl font-semibold">{taskType}</h2>
        <p className="text-sm text-gray-500">Task {taskId}</p>
      </div>
      <label className="block text-sm font-medium text-gray-700" htmlFor="task-language">Language</label>
      <select id="task-language" value={language} onChange={(event) => setLanguage(event.target.value as typeof language)} className="w-full rounded border p-2">
        <option value="javascript">JavaScript</option>
        <option value="python">Python</option>
        <option value="typescript">TypeScript</option>
      </select>
      <textarea value={code} onChange={(event) => setCode(event.target.value)} className="min-h-64 w-full rounded border p-3 font-mono text-sm" placeholder="Write your solution here" aria-label="Task solution" />
      <div className="flex gap-3">
        <button type="button" onClick={executeCode} disabled={isRunning} className="rounded bg-primary px-4 py-2 text-white">{isRunning ? "Running..." : "Execute Code"}</button>
        <button type="button" onClick={submit} className="rounded bg-secondary px-4 py-2 text-white">Submit</button>
        <button type="button" onClick={onClose} className="rounded bg-gray-200 px-4 py-2 text-gray-800">Close</button>
      </div>
      {executionResult && <div className={`rounded p-3 ${executionResult.status === "success" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}><p className="font-medium">{executionResult.status === "success" ? "Result" : "Execution error"}</p><p className="text-sm">{executionResult.output}</p></div>}
    </section>
  );
}
