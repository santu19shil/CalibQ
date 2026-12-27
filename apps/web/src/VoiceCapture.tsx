import React, { useRef, useState } from "react";

export interface VoiceCaptureProps {
  onAudioChunk: (audioChunk: Uint8Array) => void;
  onStateChange: (state: "idle" | "listening" | "speaking") => void;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onError?: (error: Error) => void;
}

export default function VoiceCapture({ onAudioChunk, onStateChange, onError }: VoiceCaptureProps) {
  const [micPermission, setMicPermission] = useState<boolean | null>(null);
  const [isListening, setIsListening] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startListening = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      streamRef.current = stream;
      recorderRef.current = recorder;
      setMicPermission(true);
      setIsListening(true);
      onStateChange("listening");
      recorder.ondataavailable = async (event) => {
        if (event.data.size > 0) onAudioChunk(new Uint8Array(await event.data.arrayBuffer()));
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setIsListening(false);
        onStateChange("idle");
      };
      recorder.start(250);
    } catch (error) {
      setMicPermission(false);
      onStateChange("idle");
      onError?.(error instanceof Error ? error : new Error("Microphone access failed"));
    }
  };

  const stopListening = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    else streamRef.current?.getTracks().forEach((track) => track.stop());
  };

  return <div className="rounded-xl bg-white p-6 shadow-md">
    <h2 className="mb-4 text-xl font-semibold">Voice Interview</h2>
    {micPermission === false && <p className="mb-4 rounded bg-red-100 p-3 text-red-800">Microphone permission denied.</p>}
    <p className="mb-4 text-sm text-gray-500">Audio capture is ready for a future backend voice session.</p>
    <div className="flex gap-3">
      <button type="button" onClick={startListening} disabled={isListening} className="rounded bg-primary px-4 py-2 text-white">{isListening ? "Listening..." : "Start Listening"}</button>
      <button type="button" onClick={stopListening} disabled={!isListening} className="rounded bg-gray-200 px-4 py-2 text-gray-800">Stop</button>
    </div>
  </div>;
}
