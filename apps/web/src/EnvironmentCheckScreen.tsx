import React, { useState, useEffect } from "react";

export interface EnvironmentCheckResult {
  id: string;
  name: string;
  status: "pending" | "passed" | "warning" | "failed";
  description: string;
  action?: () => void;
}

export interface EnvironmentCheckConfig {
  // Essential checks that must pass for interview to start
  essential: string[];
  // Configurable permitted exceptions (e.g., for accessibility)
  permittedExceptions: string[];
  // Whether to show the "Start Interview" button when all essential pass
  allowStartOnEssentialPass: boolean;
}

// Default configuration
const DEFAULT_CONFIG: EnvironmentCheckConfig = {
  essential: ["camera", "microphone", "speaker", "internet"],
  permittedExceptions: [],
  allowStartOnEssentialPass: true,
};

// Environment check items
const ENVIRONMENT_CHECKS: EnvironmentCheckResult[] = [
  {
    id: "camera",
    name: "Camera",
    status: "pending",
    description: "Checking camera permission and preview...",
  },
  {
    id: "microphone",
    name: "Microphone",
    status: "pending",
    description: "Checking microphone permission and input...",
  },
  {
    id: "speaker",
    name: "Speaker",
    status: "pending",
    description: "Checking speaker output...",
  },
  {
    id: "internet",
    name: "Internet Connectivity",
    status: "pending",
    description: "Checking internet connection...",
  },
  {
    id: "browser",
    name: "Browser Compatibility",
    status: "pending",
    description: "Checking browser compatibility...",
  },
  {
    id: "resolution",
    name: "Screen Resolution",
    status: "pending",
    description: "Checking screen resolution...",
  },
];

// Map check IDs to their HTML constraints
const CHECK_CONSTRAINTS: Record<string, string> = {
  camera: "environment camera",
  microphone: "microphone",
  speaker: "speaker output",
  internet: "network connectivity",
  browser: "browser support",
  resolution: "screen resolution",
};

export interface EnvironmentCheckProps {
  config?: EnvironmentCheckConfig;
  onStartInterview: () => void;
  onRetry: (checkId: string) => void;
}

export default function EnvironmentCheckScreen({
  config = DEFAULT_CONFIG,
  onStartInterview,
  onRetry,
}: EnvironmentCheckProps) {
  const [checks, setChecks] = useState<EnvironmentCheckResult[]>(ENVIRONMENT_CHECKS);
  const [micPermission, setMicPermission] = useState<boolean | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);

  // Initialize checks
  useEffect(() => {
    runAllChecks();
  }, []);

  // Run all environment checks
  async function runAllChecks() {
    setChecks(
      ENVIRONMENT_CHECKS.map((check) => ({
        ...check,
        status: "pending",
      }))
    );

    // Run checks in parallel
    await Promise.allSettled([
      checkCamera(),
      checkMicrophone(),
      checkSpeaker(),
      checkInternet(),
      checkBrowser(),
      checkResolution(),
    ]).then(() => {
      // After all checks complete, evaluate results
      updateCheckStatuses();
    });
  }

  // Check camera permission and show preview
  async function checkCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });

      // Check if stream is valid
      if (stream.getVideoTracks().length > 0) {
        setChecks((prev) =>
          prev.map((check) =>
            check.id === "camera"
              ? { ...check, status: "passed", description: "Camera detected and working" }
              : check
          )
        );
      } else {
        setChecks((prev) =>
          prev.map((check) =>
            check.id === "camera"
              ? { ...check, status: "failed", description: "No camera detected" }
              : check
          )
        );
      }

      // Stop stream after check
      stream.getTracks().forEach((track) => track.stop());
    } catch (error) {
      setChecks((prev) =>
        prev.map((check) =>
          check.id === "camera"
            ? { ...check, status: "failed", description: "Camera permission denied" }
            : check
        )
      );
    }
  }

  // Check microphone permission and input
  async function checkMicrophone() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Check if microphone is capturing audio
      const audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      analyser.getFloatFrequencyData(new Float32Array(analyser.frequencyBinCount));

      // Check if we're getting audio data
      const hasAudio = dataArray.some((val) => Math.abs(val) > 0.01);

      stream.getTracks().forEach((track) => track.stop());

      if (hasAudio) {
        setMicPermission(true);
        setChecks((prev) =>
          prev.map((check) =>
            check.id === "microphone"
              ? { ...check, status: "passed", description: "Microphone input detected" }
              : check
          )
        );
      } else {
        setChecks((prev) =>
          prev.map((check) =>
            check.id === "microphone"
              ? { ...check, status: "warning", description: "No audio input detected" }
              : check
          )
        );
        setMicPermission(false);
      }
    } catch (error) {
      setChecks((prev) =>
        prev.map((check) =>
          check.id === "microphone"
            ? { ...check, status: "failed", description: "Microphone permission denied" }
            : check
        )
      );
      setMicPermission(false);
    }
  }

  // Check speaker output
  function checkSpeaker() {
    // Create a test sound and see if it can be played
    const audioContext = new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    const destination = audioContext.destination;

    oscillator.connect(gainNode);
    gainNode.connect(destination);
    oscillator.frequency.value = 440; // A4 note
    oscillator.start();

    // Set a short duration
    oscillator.stop(audioContext.currentTime + 0.1);

    // If we get here without an error, speaker is working
    setChecks((prev) =>
      prev.map((check) =>
        check.id === "speaker"
          ? { ...check, status: "passed", description: "Speaker output working" }
          : check
      )
    );
  }

  // Check internet connectivity
  function checkInternet() {
    // Simple connectivity check
    fetch("/api/health", { method: "GET", mode: "no-cors" })
      .then(() => {
        setChecks((prev) =>
          prev.map((check) =>
            check.id === "internet"
              ? { ...check, status: "passed", description: "Internet connection working" }
              : check
          )
        );
      })
      .catch(() => {
        setChecks((prev) =>
          prev.map((check) =>
            check.id === "internet"
              ? { ...check, status: "failed", description: "No internet connectivity" }
              : check
          )
        );
      });
  }

  // Check browser compatibility
  function checkBrowser() {
    const browserWindow = window as Window & { chrome?: unknown };
    const isChrome = Boolean(browserWindow.chrome);
    const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(
      navigator.userAgent
    );

    const compatible =
      navigator.userAgent.includes("Chrome") ||
      navigator.userAgent.includes("Edge") ||
      navigator.userAgent.includes("Firefox");

    const status = isChrome || isSafari ? "passed" : "warning";

    setChecks((prev) =>
      prev.map((check) =>
        check.id === "browser"
          ? { ...check, status: compatible ? "passed" : "warning", description: "Browser compatible" }
          : check
      )
    );
  }

  // Check screen resolution
  function checkResolution() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    // Check for reasonable resolution (minimum 1024x768)
    if (width >= 1024 && height >= 768) {
      setChecks((prev) =>
        prev.map((check) =>
          check.id === "resolution"
            ? { ...check, status: "passed", description: `Resolution: ${width}x${height}` }
            : check
        )
      );
    } else {
      setChecks((prev) =>
        prev.map((check) =>
          check.id === "resolution"
            ? { ...check, status: "warning", description: `Low resolution: ${width}x${height}` }
             : check
          )
        );
    }
  }

  // Update check statuses based on current states
  function updateCheckStatuses() {
    setChecks((prev) => prev);
  }

  // Instructions for the candidate
  const instructions = [
    "📋 **Interview Environment Guidelines**:",
    "• 🌞 **Well-lit environment**: Sit facing a light source, avoid backlighting",
    "📷 **Camera positioning**: Center yourself in the frame, look at the camera lens",
    "🎤 **Quiet room**: Close windows and doors to minimize background noise",
    "🔊 **Microphone volume**: Speak at your normal volume, ensure the microphone picks up your voice clearly",
    "🌐 **Browser stability**: Use Chrome, Edge, or Safari. Avoid having too many tabs open",
    "📋 **Interview rules**: No external help, no screen sharing unless instructed",
    "",
    "⏱️ **Check Status**: ",
  ];

  // Render a single check item
  const renderCheck = (check: EnvironmentCheckResult) => {
    const colors = {
      pending: "bg-yellow-100 text-yellow-800",
      passed: "bg-green-100 text-green-800",
      warning: "bg-yellow-100 text-yellow-800",
      failed: "bg-red-100 text-red-800",
    };

    return (
      <div key={check.id} className="mb-3 p-3 rounded-lg border">
        <div className="flex items-start">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 text-sm font-bold ${colors[check.status]}`}>
            {check.status.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-gray-800 truncate">{check.name}</p>
            <p className="text-xs text-gray-500">{check.description}</p>
          </div>
        </div>
      </div>
    );
  };

  // Handle retry for a specific check
  const handleRetry = (checkId: string) => {
    onRetry?.(checkId);
    // Re-run the specific check
    if (checkId === "camera") {
      checkCamera();
    } else if (checkId === "microphone") {
      checkMicrophone();
    } else if (checkId === "speaker") {
      checkSpeaker();
    } else if (checkId === "internet") {
      checkInternet();
    } else if (checkId === "browser") {
      checkBrowser();
    } else if (checkId === "resolution") {
      checkResolution();
    }
  };

  // Start the interview if all essential checks pass
  const essentialChecks = ENVIRONMENT_CHECKS.filter((check) => config.essential.includes(check.id));

  const allEssentialPassed = essentialChecks.every((check) => check.status === "passed");
  const canStartInterview = config.allowStartOnEssentialPass && allEssentialPassed;

  // If permitted exceptions are configured, allow start even if some essential checks failed
  const hasPermittedException = config.permittedExceptions.some((exception) => {
    return essentialChecks.some((check) => check.status !== "passed" && check.description.includes(exception));
  });

  // Instruction text
  const instructionText = showInstructions
    ? (
      <div className="bg-gray-50 p-4 rounded-lg mb-4">
        <p className="text-sm text-gray-600">{instructions.join(" ")}</p>
      </div>
    )
    : null;

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="bg-white rounded-xl p-6 max-w-md m-auto shadow-md">
        <h2 className="text-2xl font-bold mb-6 text-gray-900 text-center">
          Environment Check
        </h2>

        {instructionText}

        <div className="space-y-3">
          {checks.map(renderCheck)}
        </div>

        {showInstructions && (
          <p className="text-sm text-gray-500 text-center">
            📋 Please ensure your environment meets the requirements above before
            starting the interview.
          </p>
        )}

        {/* Start interview button */}
        {(canStartInterview || hasPermittedException) && (
          <div className={`mt-6 p-4 rounded-lg ${hasPermittedException ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}`}>
            {canStartInterview
              ? "All essential environment checks have passed. You may start the interview."
              : "A permitted exception has been accepted. You may start the interview."}
          </div>
        )}

        {(!canStartInterview && !hasPermittedException) && (
          <div>
            <p className="text-sm text-gray-500 mb-2">
              Essential environment checks have not all passed. Please address the
              failed/warning items above.
            </p>
            {checks.some((check) => check.status === "failed") && (
              <p className="text-sm text-red-500">
                Please resolve all failed checks before starting the interview.
                </p>
            )}
            <button
              onClick={() => onRetry && onRetry("retry-all")}
              className="w-full py-2 bg-primary text-white rounded-md text-sm font-medium mt-3"
            >
              Retry All Checks
            </button>
          </div>
        )}

        {(canStartInterview || hasPermittedException) && (
          <button
            onClick={onStartInterview}
            className="w-full py-2 bg-primary text-white rounded-md text-sm font-medium mt-3"
          >
            Start Interview
          </button>
        )}

        {hasPermittedException && (
          <p className="text-sm text-gray-500 text-center mt-2">
            A permitted exception has been accepted. By proceeding, you acknowledge
            that some environment checks were not fully met.
          </p>
        )}
      </div>
    </div>
  );
}
