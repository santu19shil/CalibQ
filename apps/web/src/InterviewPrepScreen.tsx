import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { buttonVariants } from "./components/ui";

export default function InterviewPrepScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(true);
  const [blueprint, setBlueprint] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const desiredRole = location.state?.desiredRole || "Software Engineer";
  const experienceLevel = location.state?.experienceLevel || "mid";

  useEffect(() => {
    const fetchBlueprint = async () => {
      setIsLoading(true);
      try {
        const res = await fetch("http://localhost:3001/api/blueprint/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ desiredRole, experienceLevel }),
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.message || "Failed to generate blueprint");
        }

        const data = await res.json();
        setBlueprint(data.blueprint);
        setIsLoading(false);
      } catch (err: any) {
        setError(err.message || "Failed to prepare interview");
        setIsLoading(false);
      }
    };

    fetchBlueprint();
  }, [desiredRole, experienceLevel]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-8">
        <div className="bg-white rounded-xl p-8 max-w-md w-full shadow-md">
          <div className="flex justify-center items-center h-20">
            <svg
              className="animate-spin h-12 w-12 text-primary"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0c0-4.4 4.5-8 8-8l1-2 8 2c3.3 0 3.33 1.06.33 4.23A11.955 11.955 0 0112 22c-6.65 0-11.95-5.4-11.95-11s5.35-11 11.95-11z" />
            </svg>
          </div>
          <p className="mt-4 text-center text-sm text-gray-500"> Preparing your interview...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-white rounded-xl p-8 max-w-md m-auto shadow-md">
          <h2 className="text-2xl font-bold mb-6 text-gray-900 text-center">Interview Preparation</h2>
          <div className="mb-4 p-3 rounded bg-red-100 text-red-800 text-center">{error}</div>
          <button onClick={() => navigate("/resume")} className={buttonVariants({ secondary: true })}>
            Upload Resume
          </button>
          <button onClick={() => navigate("/")} className={buttonVariants({})}>Home</button>
        </div>
      </div>
    );
  }

  if (!blueprint) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="bg-white rounded-xl p-8 max-w-2xl m-auto shadow-md">
          <h2 className="text-2xl font-bold mb-6 text-gray-900 text-center">Interview Blueprint</h2>
          <p className="text-sm text-gray-500 mb-8">Your interview blueprint is being generated based on your resume and desired role.</p>
          <div className="animate-spin rounded-bounce h-12 w-12 mx-auto text-primary mb-6" />
          <p className="text-center text-sm text-gray-500"> Preparing interview blueprint for {desiredRole} role...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white rounded-xl p-8 max-w-3xl m-auto shadow-md">
        <h2 className="text-2xl font-bold mb-6 text-gray-900 text-center">
          Interview Blueprint: {desiredRole}
        </h2>

        <div className="mb-6 p-4 rounded-lg bg-blue-50 border border-blue-200">
          <p className="text-sm text-gray-600">
            <strong>Duration:</strong> {blueprint.suggestedDurationRange.min}-{blueprint.suggestedDurationRange.max} minutes
          </p>
          <p className="text-sm text-gray-600 mt-2">
            <strong>Coverage:</strong> {blueprint.minimumCoverage.technical}% technical,
            {blueprint.minimumCoverage.hrBehavioral}% HR/behavioral,
            {blueprint.minimumCoverage.practical}% practical,
            {blueprint.minimumCoverage.communication}% communication
          </p>
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-500 mb-4">Required Skills</h3>
          <div className="grid grid-cols-2 gap-3">
            {blueprint.requiredSkills.map((skill: any, idx: number) => (
              <span
                key={idx}
                className="inline-flex items-center rounded-md bg-blue-100 px-3 py-1.5 text-xs font-medium text-blue-700"
              >
                {skill.name} {skill.level ? `(${skill.level})` : ""}
              </span>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-500 mb-4">Core Technical Topics</h3>
          <div className="grid grid-cols-2 gap-3">
            {blueprint.coreTechnicalTopics.map((topic: any, idx: number) => (
              <div key={idx} className="border rounded-lg p-3 hover:bg-blue-50 transition-colors">
                <p className="font-medium">{topic.topic}</p>
                <p className="text-xs text-gray-400 line-clamp-1">{topic.description || ""}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-500 mb-4">Resume-Specific Questions</h3>
          {blueprint.resumeSpecificQuestions.map((q: any, idx: number) => (
            <div key={idx} className="border rounded-lg p-3 hover:bg-gray-50 transition-colors mb-2">
              <p className="font-medium">Q{idx + 1}: {q.question}</p>
              {q.relatedField && <p className="text-xs text-gray-400">Related to: {q.relatedField}</p>}
              <p className="text-xs text-gray-400">Difficulty: {q.difficulty}</p>
            </div>
          ))}
          {blueprint.resumeSpecificQuestions.length === 0 && (
            <p className="text-sm text-gray-400 mt-2">No resume-specific questions generated.</p>
          )}
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-500 mb-4">Project Validation Questions</h3>
          {blueprint.projectValidationQuestions.map((q: any, idx: number) => (
            <div key={idx} className="border rounded-lg p-3 hover:bg-gray-50 transition-colors mb-2">
              <p className="font-medium">Project: {q.projectName}</p>
              <p className="text-xs text-gray-400">Technologies: {q.technologiesUsed?.join(", ") || "—"}</p>
              <p className="text-xs text-gray-400">Q: {q.validationQuestions[0]}</p>
            </div>
          ))}
          {blueprint.projectValidationQuestions.length === 0 && (
            <p className="text-sm text-gray-400 mt-2">No project validation questions generated.</p>
          )}
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-500 mb-4">Programming & Problem-Solving</h3>
          {blueprint.programmingTopics.map((topic: any, idx: number) => (
            <div key={idx} className="border rounded-lg p-3 hover:bg-gray-50 transition-colors mb-2">
              <p className="font-medium">{topic.topic}</p>
              <p className="text-xs text-gray-400">{topic.problemStatement}</p>
              <p className="text-xs text-gray-400">Difficulty: {topic.difficulty}</p>
            </div>
          ))}
          {blueprint.programmingTopics.length === 0 && (
            <p className="text-sm text-gray-400 mt-2">No programming topics (non-technical role).</p>
          )}
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-500 mb-4">HR & Behavioral Topics</h3>
          {blueprint.hrBehavioralTopics.map((topic: any, idx: number) => (
            <div key={idx} className="border rounded-lg p-3 hover:bg-gray-50 transition-colors mb-2">
              <p className="font-medium">{topic.topic}</p>
              <p className="text-xs text-gray-400">{topic.scenario}</p>
              <p className="text-xs text-gray-400">Criteria: {topic.assessmentCriteria.join(", ")}</p>
            </div>
          ))}
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-500 mb-4">Communication Assessment Criteria</h3>
          <div className="grid grid-cols-3 gap-2">
            {blueprint.communicationCriteria.map((c: any, idx: number) => (
              <div key={idx} className="border rounded-sm p-2 text-xs text-gray-500">
                <p className="font-medium">{c.criterion}</p>
                <p className="text-xs text-gray-300">{c.description || ""}</p>
                <p className="text-xs text-gray-300">Weight: {c.weight}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-500 mb-4">Difficulty Progression</h3>
          {blueprint.difficultyProgression.map((step: any, idx: number) => (
            <div key={idx} className="border rounded-sm p-2 text-sm text-gray-500 mb-1">
              {step.fromLevel} → {step.toLevel}: {step.stepDescription}
            </div>
          ))}
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-medium text-gray-500 mb-4">Scoring Rubric</h3>
          <p className="text-sm text-gray-500 mb-2">Overall Max Score: {blueprint.scoringRubric.overallMaxScore}</p>
          {blueprint.scoringRubric.rubric.map((entry: any, idx: number) => (
            <div key={idx} className="border rounded-sm p-2 text-sm mb-1">
              <p className="font-medium">{entry.criterion}</p>
              <p className="text-xs text-gray-400">Level: {entry.level}</p>
              <p className="text-xs text-gray-300">{entry.description}</p>
            </div>
          ))}
        </div>

        <div className="pt-6 border-t border-gray-200">
          <div className="grid gap-3 grid-cols-2 md:grid-cols-3">
            <button
              onClick={() => navigate("/interview", { state: { desiredRole, experienceLevel, blueprint } })}
              className={buttonVariants({ primary: true })}
            >
              Start Interview
            </button>
            <button onClick={() => navigate("/resume")} className={buttonVariants({ secondary: true })}>
              Upload Different Resume
            </button>
            <button onClick={() => navigate("/")} className={buttonVariants({})}>Home</button>
          </div>
        </div>
      </div>
    </div>
  );
}
