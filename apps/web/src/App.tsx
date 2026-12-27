import React, { useState } from "react";
import ResumeScreen from "./ResumeScreen";
import EnvironmentCheckScreen from "./EnvironmentCheckScreen";

function App() {
  const [showResume, setShowResume] = useState(true);

  // Handle retry from environment check
  const handleRetry = () => {
    // Reload to re-run checks
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {showResume ? (
        <EnvironmentCheckScreen
          onStartInterview={() => setShowResume(false)}
          onRetry={handleRetry}
        />
      ) : (
        <ResumeScreen />
      )}
    </div>
  );
}

export default App;
