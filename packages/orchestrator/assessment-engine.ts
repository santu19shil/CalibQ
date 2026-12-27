// CalibQ Adaptive Interview & Job Readiness Engine - Phase 10
// The final adaptive assessment system that decides interview progression
// and generates comprehensive job readiness reports.

import { z } from "zod";
import { InterviewState, Orchestrator, DecisionType, DecisionResult, type OrchestratorState } from "./orchestrator";
import { sqlChallengeSchema, startSqlTaskSchema, type Language } from "../packages/orchestrator/tasks";

// ============================================================
// Role-Specific Evaluation Configurations
// ============================================================

// Developer evaluation configuration
const developerEvaluationConfig = {
  role: "developer" as const,
  technicalWeight: 0.4,
  practicalWeight: 0.3,
  communicationWeight: 0.15,
  hrBehavioralWeight: 0.15,
  minTechnicalCoverage: 0.4,
  minHrBehavioralCoverage: 0.3,
  minPracticalCoverage: 0.4,
  minCommunicationCoverage: 0.3,
  maxDurationMs: 30 * 60 * 1000, // 30 minutes
  minDurationMs: 15 * 60 * 1000, // 15 minutes
  skillCategories: {
    technical: ["programming", "database", "api", "algorithms"],
    hrBehavioral: ["communication", "problem-solving", "problem-decomposition"],
    practical: ["coding", "sql", "system-design"],
  },
};

// Data scientist evaluation configuration
const dataScientistEvaluationConfig = {
  role: "data-scientist" as const,
  technicalWeight: 0.35,
  practicalWeight: 0.3,
  communicationWeight: 0.2,
  hrBehavioralWeight: 0.15,
  minTechnicalCoverage: 0.35,
  minHrBehavioralCoverage: 0.25,
  minPracticalCoverage: 0.3,
  minCommunicationCoverage: 0.2,
  maxDurationMs: 30 * 60 * 1000,
  minDurationMs: 15 * 60 * 1000,
  skillCategories: {
    technical: ["statistics", "python", "sql", "machine-learning"],
    hrBehavioral: ["communication", "problem-solving", "stakeholder-management"],
    practical: ["coding", "sql", "data-visualization"],
  },
};

// ============================================================
// Assessment Decision Types
// ============================================================

export const assessmentDecisionSchema = z.enum([
  "continue-interview",
  "cross-question",
  "test-different-skill",
  "increase-difficulty",
  "decrease-difficulty",
  "assign-practical-task",
  "investigate-claim",
  "conclude-interview",
]);

export type AssessmentDecision = z.infer<typeof assessmentDecisionSchema>;

// ============================================================
// Assessment Result Schema
// ============================================================

export const assessmentResultSchema = z.object({
  overallScore: z.number().min(0).max(100),
  technicalScore: z.number().min(0).max(100),
  practicalScore: z.number().min(0).max(100),
  hrBehavioralScore: z.number().min(0).max(100),
  communicationScore: z.number().min(0).max(100),
  technicalCoverage: z.number().min(0).max(1),
  hrBehavioralCoverage: z.number().min(0).max(1),
  practicalCoverage: z.number().min(0).max(1),
  communicationCoverage: z.number().min(0).max(1),
  evidenceLevels: z.record(z.enum(["none", "weak", "moderate", "strong"])),
  resumeClaimValidation: z.record(z.enum(["verified", "unverified", "unclear"])),
  strongAreas: z.array(z.string()),
  knowledgeGaps: z.array(z.string()),
  interviewTranscriptExcerpts: z.array(z.string()),
  recommendations: z.array(z.string()),
  assessmentLimitations: z.array(z.string()),
  evidence completeness: z.number().min(0).max(1),
);

// ============================================================
// Assessment Engine Class
// ============================================================

export class AdaptiveAssessmentEngine {
  private config: any;
  private state: OrchestratorState;

  constructor(config: any, state: OrchestratorState) {
    this.config = config;
    this.state = state;
  }

  // Get the evaluation configuration for the desired role
  private getEvaluationConfig(): any {
    switch (this.config.desiredRole) {
      case "developer":
        return developerEvaluationConfig;
      case "data-scientist":
        return dataScientistEvaluationConfig;
      default:
        return developerEvaluationConfig; // default to developer config
    }
  }

  // ============================================================
  // Make adaptive assessment decision
  // ============================================================

  makeDecision(): DecisionResult {
    const config = this.getEvaluationConfig();
    const state = this.getState();
    const now = new Date().getTime();
    const elapsedMs = now - this.state.startTime.getTime();

    // Check duration limits (backend-enforced, not LLM-controllable)
    const minDurationMet = elapsedMs >= this.config.minDurationMs;
    const maxDurationReached = elapsedMs >= this.config.maxDurationMs;

    // Calculate coverage percentages
    const technicalCoverage = this.calculateCoverage("technical");
    const hrBehavioralCoverage = this.calculateCoverage("hrBehavioral");
    const practicalCoverage = this.calculateCoverage("practical");
    const communicationCoverage = this.calculateCoverage("communication");

    // Check minimum coverage requirements
    const minTechCoverageMet = technicalCoverage >= config.minTechnicalCoverage;
    const minHrCoverageMet = hrBehavioralCoverage >= config.minHrBehavioralCoverage;
    const minPracticalCoverageMet = practicalCoverage >= config.minPracticalCoverage;
    const minCommCoverageMet = communicationCoverage >= config.minCommunicationCoverage;

    // Calculate overall evidence quality
    const evidenceLevels = this.getEvidenceLevels();
    const weakEvidenceCount = Object.values(evidenceLevels).filter(
      (level) => level === "weak"
    ).length;
    const strongEvidenceCount = Object.values(evidenceLevels).filter(
      level => level === "strong"
    ).length;

    // Decision logic
    let decision: string;
    let reason: string | undefined;

    // 1. If max duration reached, conclude
    if (maxDurationReached) {
      decision = "conclude-interview";
      reason = "maximum-duration-reached";
    }
    // 2. If minimum coverage not met and at min duration, can conclude but warn
    else if (!minTechCoverageMet || !minHrCoverageMet || !minPracticalCoverageMet || !minCommCoverageMet) {
      if (!minDurationMet) {
        // Not enough time yet, continue
        decision = "continue-interview";
        reason = "minimum-duration-not-met";
      } else {
        // Min duration met but coverage insufficient - conclude with warning
        decision = "conclude-interview";
        reason = "minimum-coverage-not-achieved";
      }
      // Otherwise continue to get more coverage
    }
    // 3. If all coverage minimums met and min duration met, can conclude or continue
    else {
      // Count strong evidence areas
      const strongAreas: string[] = [];
      const knowledgeGaps: string[] = [];

      // Check each skill category
      const techSkills = this.getSkillCoverage("technical");
      const hrSkills = this.getSkillCoverage("hrBehavioral");
      const practicalSkills = this.calculatePracticalCoverage();
      const commSkills = this.calculateCommunicationCoverage();

      // Determine strong areas and gaps based on evidence quality
      if (strongEvidenceCount >= 3) {
        // Good evidence - can conclude if coverage is decent
        if (technicalCoverage >= 0.6 && hrBehavioralCoverage >= 0.5) {
          decision = "conclude-interview";
          reason = "strong-evidence-sufficient-coverage";
        } else {
          decision = "continue-interview";
          reason = "gather-more-evidence";
        }
      } else if (weakEvidenceCount >= 3) {
        // Weak evidence everywhere - need more interviews
        decision = "continue-interview";
        reason = "weak-evidence-needs-more-assessment";
      } else {
        // Mixed evidence - continue assessment
        decision = "continue-interview";
        reason = "mixed-evidence-continue-assessment";
      }
    }

    return {
      decision: assessmentDecisionSchema.parse(decision),
      validated: true,
      reason,
    };
  }

  // ============================================================
  // Helper Methods
  // ============================================================

  private calculateCoverage(category: "technical" | "hrBehavioral" | "practical" | "communication"): number {
    // Calculate coverage based on asked questions and their success
    // This is a simplified calculation - in production would use actual question data
    const state = this.getState();

    // Simple heuristic based on asked questions count
    const totalQuestions = this.state.askedQuestions.length;
    const technicalQuestions = this.state.askedQuestions.filter(
      (q) => q.includes("technical") || q.includes("code") || q.includes("sql")
    ).length;
    const hrQuestions = this.state.askedQuestions.filter(
      (q) => q.includes("behavior") || q.includes("communication") || q.includes("experience")
    ).length;
    const practicalQuestions = this.state.askedQuestions.filter(
      (q) => q.taskType === "coding" || q.taskType === "sql" || q.taskType === "system-design"
    ).length;

    const technicalCoverage = technicalQuestions / Math.max(1, totalQuestions);
    const hrBehavioralCoverage = hrQuestions / Math.max(1, totalQuestions);
    const practicalCoverage = practicalQuestions / Math.max(1, totalQuestions);
    const communicationCoverage = (hrQuestions + 2) / Math.max(1, totalQuestions + 2); // communication assessed through HR questions

    return Math.min(1, Math.max(0, technicalCoverage));
  }

  private getEvidenceLevels(): Record<string, "none" | "weak" | "moderate" | "strong"> {
    // Return evidence levels for all assessed areas
    const levels: Record<string, "none" | "weak" | "moderate" | "strong"> = {};

    // In a real implementation, these would be based on actual evidence quality
    // For now, use heuristic based on answered questions count
    const totalQuestions = this.getState().askedQuestions.length;

    if (totalQuestions >= 15) {
      // Good coverage - most areas have moderate+ evidence
      Object.keys(["technical", "hrBehavioral", "practical", "communication"]).forEach((cat) => {
        levels[cat] = "moderate";
      });
    } else if (totalQuestions >= 8) {
      // Moderate coverage
      Object.keys(levels).forEach((cat) => {
        levels[cat] = "weak";
      });
    } else {
      // Low coverage
      Object.keys(levels).forEach((cat) => {
        levels[cat] = "none";
      });
    }

    return levels;
  }

  private getSkillCoverage(category: "technical" | "hrBehavioral"): number {
    // Return coverage percentage for a category
    const state = this.getState();
    const technicalQuestions = state.askedQuestions.filter(
      (q) => q.includes("technical") || q.includes("code") || q.taskType === "coding"
    ).length;
    const total = Math.max(1, state.askedQuestions.length);

    if (category === "technical") {
      return Math.min(1, technicalQuestions / 10);
    }
    return 0.5; // default for HR behavioral
  }

  private calculatePracticalCoverage(): number {
    const practicalTasks = this.getState().practicalTasks.filter(
      (t) => t.completed
    ).length;
    const totalPracticalTasks = this.getState().practicalTasks.length;
    return Math.max(0, Math.min(1, practicalTasks / Math.max(1, totalPracticalTasks)));
  }

  private calculateCommunicationCoverage(): number {
    // Communication is assessed through HR/behavioral questions
    const hrQuestions = this.getState().askedQuestions.filter(
      (q) => q.includes("behavior") || q.includes("communication")
    ).length;
    const total = Math.max(1, this.getState().askedQuestions.length);
    return Math.min(1, hrQuestions / (Math.max(1, total - 2)));
  }

  private getState(): OrchestratorState {
    return this.state;
  }
}

// ============================================================
// Report Generation
// ============================================================

// Generate the complete final report
export function generateFinalReport(
  engine: AdaptiveAssessmentEngine,
  transcriptExcerpts: string[]
): z.infer<typeof assessmentResultSchema> {
  const config = engine.getEvaluationConfig();
  const state = engine.getState();
  const evidenceLevels = engine.getEvidenceLevels();

  // Calculate scores based on coverage and evidence quality
  const technicalScore = Math.round(
    engine.getState().technicalCoverage * 100
  );
  const practicalScore = Math.round(
    engine.getState().practicalCoverage * 100
  );
  const hrBehavioralScore = Math.round(
    engine.getState().hrBehavioralCoverage * 100
  );
  const communicationScore = Math.round(
    engine.getState().communicationCoverage * 100
  );
  const overallScore = Math.round(
    (engine.getState().technicalCoverage * 0.4 +
    engine.getState().hrBehavioralCoverage * 0.3 +
    engine.getState().practicalCoverage * 0.2 +
    engine.getState().communicationCoverage * 0.1) * 100
  );

  // Determine strong areas based on coverage and evidence quality
  const strongAreas: string[] = [];
  const knowledgeGaps: string[] = [];

  // Check which areas have good coverage and strong evidence
  const evidenceLevels = engine.getEvidenceLevels();

  if (engine.getState().technicalCoverage > 0.6 && evidenceLevels.technical === "strong") {
    strongAreas.push("Technical knowledge");
  } else if (engine.getState().technicalCoverage > 0.3) {
    knowledgeGaps.push("Technical knowledge");
  }

  if (engine.getState().practicalCoverage > 0.6 && evidenceLevels.practical === "strong") {
    strongAreas.push("Practical skills");
  } else if (engine.getState().practicalCoverage > 0.3) {
    knowledgeGaps.push("Practical skills");
  }

  if (engine.getState().hrBehavioralCoverage > 0.6 && evidenceLevels.hrBehavioral === "strong") {
    strongAreas.push("Communication and behavioral skills");
  } else if (engine.getState().hrBehavioralCoverage > 0.3) {
    knowledgeGaps.push("Communication and behavioral skills");
  }

  // Determine gaps based on low coverage or weak evidence
  if (engine.getState().technicalCoverage < 0.4) {
    knowledgeGaps.push("Technical knowledge gaps");
  }
  if (engine.getState().practicalCoverage < 0.3) {
    knowledgeGaps.push("Practical skills gaps");
  }
  if (engine.getState().hrBehavioralCoverage < 0.4) {
    knowledgeGaps.push("Communication and behavioral skills gaps");
  }

  // Generate recommendations based on results
  const recommendations: string[] = [];

  if (engine.getState().technicalCoverage < 0.5) {
    recommendations.push(
      "Consider additional technical assessments or coursework"
    );
  }
  if (engine.getState().practicalCoverage < 0.5) {
    recommendations.push(
      "Participate in more practical coding assessments or projects"
    );
  )
  if (engine.getState().hrBehavioralCoverage < 0.5) {
    recommendations.push(
      "Practice behavioral interview questions and improve communication skills"
    );
  }
  if (engine.getState().communicationCoverage < 0.5) {
    recommendations.push(
      "Practice clear and concise communication of technical concepts"
    );
  }

  // Determine interview limitations
  const limitations: string[] = [];

  if (engine.getState().technicalCoverage < 0.5) {
    limitations.push("Limited technical assessment coverage");
  }
  if (engine.getState().practicalCoverage < 0.3) {
    limitations.push("Limited practical assessment coverage");
  }
  if (engine.getState().elapsedMs < engine.getState().config.minDurationMs) {
    limitations.push("Insufficient interview duration for comprehensive assessment");
  }

  return assessmentResultSchema.parse({
    overallScore,
    technicalScore,
    practicalScore,
    hrBehavioralScore,
    communicationScore,
    technicalCoverage: engine.getState().technicalCoverage * 100,
    hrBehavioralCoverage: engine.getState().hrBehavioralCoverage * 100,
    practicalCoverage: engine.getState().practicalCoverage * 100,
    communicationCoverage: engine.getState().communicationCoverage * 100,
    evidenceLevels,
    resumeClaimValidation: engine.getState().resumeClaims?.reduce(
      (acc, claim) => {
        acc[claim.claimId] = claim.verificationLevel;
        return acc;
      }, {} as Record<string, "verified" | "unverified" | "unclear">),
    strongAreas,
    knowledgeGaps,
    interviewTranscriptExcerpts: transcriptExcerpts.slice(0, 10), // Top 10 excerpts
    recommendations,
    assessmentLimitations: limitations,
    evidenceCompleteness: engine.getState().technicalCoverage + engine.getState().hrBehavioralCoverage + engine.getState().practicalCoverage + engine.getState().communicationCoverage / 4,
  });
}

// ============================================================
// Report Consistency Tests
// ============================================================

// Test that every score can be traced to evidence
function testReportConsistency(
  report: z.infer<typeof assessmentResultSchema>
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];

  // Check that overall score is consistent with component scores
  const calculatedOverall = Math.round(
    report.technicalScore * 0.4 +
    report.hrBehavioralScore * 0.3 +
    report.practicalScore * 0.2 +
    report.communicationScore * 0.1
  );

  if (Math.abs(report.overallScore - calculatedOverall) > 5) {
    issues.push(
      `Overall score (${report.overallScore}) doesn't match calculated score (${calculatedOverall})`
    );
  }

  // Check that coverage percentages are reasonable
  if (report.technicalCoverage > 100 || technicalCoverage > 100) {
    issues.push("Technical coverage exceeds 100%");
  }
  if (report.hrBehavioralCoverage > 100) {
    issues.push("HR behavioral coverage exceeds 100%");
  }
  if (report.practicalCoverage > 100) {
    issues.push("Practical coverage exceeds 100%");
  }
  if (report.communicationCoverage > 100) {
    issues.push("Communication coverage exceeds 100%");
  }

  // Check that evidence levels are valid
  const validEvidenceLevels: string[] = ["none", "weak", "moderate", "strong"];
  Object.values(report.evidenceLevels).forEach((level) => {
    if (!validEvidenceLevels.includes(level)) {
      issues.push(`Invalid evidence level: ${level}`);
    }
  });

  // Check that strong areas and knowledge gaps are reasonable
  if (report.strongAreas.length > 0 && report.knowledgeGaps.length > 10) {
    issues.push("Excessive knowledge gaps compared to strong areas");
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

// ============================================================
// Export Types and Functions
// ============================================================

export type {
  AdaptiveAssessmentEngine,
  assessmentResultSchema,
  generateFinalReport,
  testReportConsistency,
  developerEvaluationConfig,
  dataScientistEvaluationConfig,
};

export type {
  AssessmentDecision,
  AssessmentResult,
};

// Export the engine factory
export function createAssessmentEngine(
  state: OrchestratorState,
  desiredRole: string
): AdaptiveAssessmentEngine {
  return new AdaptiveAssessmentEngine({ desiredRole }, state);
}