import React, { useState, useEffect } from "react";
import { apiUrl } from "./api";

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

export interface EnvironmentCheckProps {
  onStartInterview: () => void;
  onRetry: (checkId: string) => void;
}

export default function EnvironmentCheckScreen({
  onStartInterview,
  onRetry,
}: EnvironmentCheckProps) {
  const [checks, setChecks] = useState<EnvironmentCheckResult[]>(ENVIRONMENT_CHECKS);
  const [canStart, setCanStart] = useState(false);

  // Run all environment checks and set canStart
  useEffect(() => {
    void runAllChecks();
  }, []);

  async function runAllChecks() {
    const nextChecks: EnvironmentCheckResult[] = ENVIRONMENT_CHECKS.map((check) => ({
      ...check,
      status: "pending",
      description: check.description,
    }));

    // Check camera
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      if (stream.getVideoTracks().length > 0) {
        nextChecks[0].status = "passed";
        nextChecks[0].description = "Camera detected";
      } else {
        nextChecks[0].status = "failed";
        nextChecks[0].description = "No camera";
      }
      stream.getTracks().forEach((track) => track.stop());
    } catch (error) {
      nextChecks[0].status = "failed";
      nextChecks[0].description = "Camera denied";
    }

    // Check microphone
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(dataArray);
      const hasAudio = dataArray.some((val) => Math.abs(val) > 0.01);
      stream.getTracks().forEach((track) => track.stop());
      await audioContext.close();
      if (hasAudio) {
        nextChecks[1].status = "passed";
        nextChecks[1].description = "Microphone input detected";
      } else {
        nextChecks[1].status = "failed";
        nextChecks[1].description = "No audio input";
      }
    } catch (error) {
      nextChecks[1].status = "failed";
      nextChecks[1].description = "Microphone denied";
    }

    // Check speaker
    try {
      const audioContext = new AudioContext();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      const destination = audioContext.destination;
      oscillator.connect(gainNode);
      gainNode.connect(destination);
      oscillator.frequency.value = 440;
      oscillator.stop(audioContext.currentTime + 0.1);
      nextChecks[2].status = "passed";
      nextChecks[2].description = "Speaker working";
    } catch (error) {
      nextChecks[2].status = "failed";
      nextChecks[2].description = "Speaker failed";
    }

    // Check internet
    try {
      const internetResponse = await fetch(apiUrl("/api/health"), { method: "GET" });
      if (internetResponse.ok) {
        nextChecks[3].status = "passed";
        nextChecks[3].description = "Internet OK";
      } else {
        nextChecks[3].status = "failed";
        nextChecks[3].description = "No internet";
      }
    } catch (error) {
      nextChecks[3].status = "failed";
      nextChecks[3].description = "No internet";
    }

    setChecks(nextChecks);
    // Set canStart based on essential checks
    const essential = ENVIRONMENT_CHECKS.filter((check) => DEFAULT_ESSENTIAL.includes(check.id));
    setCanStart(essential.every((check) => check.status === "passed"));
  }

  // Determine if interview can start
  useEffect(() => {
    const essential = ENVIRONMENT_CHECKS.filter((check) => DEFAULT_ESSENTIAL.includes(check.id));
    const allPassed = essential.every((check) => check.status === "passed");
    setCanStart(allPassed);
  }, [checks]);

  const handleRetry = (checkId: string) => {
    onRetry?.(checkId);
    void runAllChecks();
  };

  // Helper to get status class
  const getStatusClass = (status: string) => {
    if (status === "passed") return "bg-green-100 text-green-800";
    if (status === "failed") return "bg-red-100 text-red-800";
    if (status === "warning") return "bg-yellow-100 text-yellow-800";
    return "bg-gray-100 text-gray-700";
  };

  return (
    <main className="min-h-screen bg-gray-50 p-3">
      <section className="bg-white p-3">
        <h2 className="text-sm font-semibold text-gray-900 mb-2 text-center">Environment Check</h2>

        <div className="space-y-2">
          {checks.map((check) => (
            <div key={check.id} className="p-2 border">
              <div className="flex items-start">
                <div
                  className={`w-6 h-6 rounded flex items-center justify-center mr-2 text-xs font-bold ${getStatusClass(check.status)}`}
                >
                  {check.status.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-700 truncate">{check.name}</p>
                  <p className="text-xs text-gray-500">{check.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {canStart && (
          <div className="mt-2 p-2 bg-green-100 text-green-800 text-center">
            <p>All essential environment checks have passed. You may start the interview.</p>
          </div>
        )}

        {(!canStart) && (
          <div>
            <p className="text-sm text-gray-500 mb-1">Essential checks have not all passed.</p>
            <button
              onClick={() => handleRetry("retry-all")}
              className="w-full py-1 bg-primary text-white rounded-xs text-xs font-medium mt-1"
            >
              Retry All Checks
            </button>
          </div>
        )}

        {canStart && (
          <button
            onClick={onStartInterview}
            className="w-full py-1 bg-primary text-white rounded-xs text-xs font-medium mt-1"
          >
            Start Interview
          </button>
        )}
      </section>
    </main>
  );
}