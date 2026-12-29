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
  const [hasInitiatedChecks, setHasInitiatedChecks] = useState(false);

  // Initialize environment check results without auto-requesting permissions
  useEffect(() => {
    // Set initial pending state without requesting devices
    const initialChecks: EnvironmentCheckResult[] = ENVIRONMENT_CHECKS.map((check) => ({
      ...check,
      status: "pending",
      description: check.description,
    }));
    setChecks(initialChecks);
    // Do NOT call runAllChecks() automatically - permissions must be user-initiated
  }, []);

  async function runAllChecks(userInitiated: boolean) {
    if (userInitiated) setHasInitiatedChecks(true);
    const nextChecks: EnvironmentCheckResult[] = ENVIRONMENT_CHECKS.map((check) => ({
      ...check,
      status: "pending",
      description: check.description,
    }));

    // Check camera - only if user initiated or we have prior permission
    if (userInitiated || checks[0]?.status === "passed") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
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
        // If user hasn't initiated, keep as pending rather than showing "denied"
        if (!userInitiated) {
          nextChecks[0].status = "pending";
          nextChecks[0].description = "Camera not checked";
        } else {
          nextChecks[0].status = "failed";
          nextChecks[0].description = "Camera denied";
        }
      }
    }

    // Check microphone - only if user initiated or we have prior permission
    if (userInitiated || checks[1]?.status === "passed") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const hasAudio = stream.getAudioTracks().some((track) => track.enabled);
        stream.getTracks().forEach((track) => track.stop());
        if (hasAudio) {
          nextChecks[1].status = "passed";
          nextChecks[1].description = "Microphone input detected";
        } else {
          nextChecks[1].status = "failed";
          nextChecks[1].description = "No audio input";
        }
      } catch (error) {
        // If user hasn't initiated, keep as pending rather than showing "denied"
        if (!userInitiated) {
          nextChecks[1].status = "pending";
          nextChecks[1].description = "Microphone not checked";
        } else {
          nextChecks[1].status = "failed";
          nextChecks[1].description = "Microphone denied";
        }
      }
    }

    // Check speaker - always possible without user media
    try {
      const audioContext = new AudioContext();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      const destination = audioContext.destination;
      oscillator.connect(gainNode);
      gainNode.connect(destination);
      oscillator.frequency.value = 440;
      oscillator.start();
      oscillator.stop(audioContext.currentTime + 0.1);
      window.setTimeout(() => { void audioContext.close(); }, 150);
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
    setCanStart(nextChecks
      .filter((check) => DEFAULT_ESSENTIAL.includes(check.id))
      .every((check) => check.status === "passed"));
  }

  // Determine if interview can start
  useEffect(() => {
    const essential = checks.filter((check) => DEFAULT_ESSENTIAL.includes(check.id));
    const allPassed = essential.every((check) => check.status === "passed");
    setCanStart(allPassed);
  }, [checks]);

  const handleRetry = (checkId: string) => {
    onRetry?.(checkId);
    // Reset checks to pending so user can re-initiate
    setChecks(ENVIRONMENT_CHECKS.map((check) => ({
      ...check,
      status: "pending",
      description: check.description,
    })));
    setHasInitiatedChecks(false);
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

        {/* Permission initiation section */}
        {hasInitiatedChecks ? null : (
          <div className="mt-4 p-4 bg-gray-900/50 rounded-border border-gray-700/20 text-left">
            <p className="font-medium text-gray-300 mb-2">
              Click "Start Device Check" to verify camera and microphone access
            </p>
            <p className="text-xs text-gray-500">
              This helps ensure the best interview experience. You can deny access and
              still use the platform for text-based interviews.
            </p>
            <button
              onClick={() => void runAllChecks(true)}
              className="mt-3 w-full rounded bg-primary px-3 py-2 text-xs font-medium text-white"
            >
              Start Device Check
            </button>
          </div>
        )}

        {/* Results after check initiation */}
        {hasInitiatedChecks && (
          <>
            {canStart && (
              <div className="mt-2 p-2 bg-green-100 text-green-800 text-center">
                <p>All essential environment checks have passed. You may start the interview.</p>
              </div>
            )}

            {!canStart && (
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

          </>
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
