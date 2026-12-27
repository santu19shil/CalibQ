import React, { useState } from "react";
import VoiceCapture from "./VoiceCapture";

export interface VoiceInterviewProps { desiredRole: string; onInterviewEnd?: () => void; }

export default function VoiceInterview({ desiredRole, onInterviewEnd }: VoiceInterviewProps) {
  const [voiceState, setVoiceState] = useState<"idle" | "listening" | "speaking">("idle");
  const [capturedBytes, setCapturedBytes] = useState(0);

  return <div className="min-h-screen bg-gray-50 p-4">
    <div className="m-auto max-w-2xl rounded-xl bg-white p-6 shadow-md">
      <h2 className="mb-6 text-center text-2xl font-bold">AI Interview: {desiredRole}</h2>
      <div className={`mb-4 rounded-lg p-3 ${voiceState === "speaking" ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-800"}`}>
        <p className="text-sm"><strong>Session state:</strong> {voiceState}</p>
        <p className="text-xs">Captured audio: {capturedBytes} bytes</p>
      </div>
      <VoiceCapture onAudioChunk={(chunk) => setCapturedBytes((current) => current + chunk.byteLength)} onStateChange={setVoiceState} onError={(error) => console.error(error)} />
      <button type="button" onClick={onInterviewEnd} className="mt-6 rounded bg-gray-200 px-4 py-2 text-gray-800">End Interview</button>
    </div>
  </div>;
}
