// CalibQ Central AI Orchestrator - Structured Decision Schemas
// All decisions use Zod validation with strict output types

import { z } from "zod";

// ============================================================
// Decision Types
// ============================================================

export type DecisionType =
  | "ASK_QUESTION"
  | "ASK_FOLLOW_UP"
  | "ASK_CLARIFICATION"
  | "INCREASE_DIFFICULTY"
  | "DECREASE_DIFFICULTY"
  | "START_CODING_TASK"
  | "START_SYNTAX_TASK"
  | "START_DEBUGGING_TASK"
  | "START_SQL_TASK"
  | "START_WRITTEN_TASK"
  | "START_SYSTEM_DESIGN_TASK"
  | "INVESTIGATE_RESUME_CLAIM"
  | "END_INTERVIEW";

// ============================================================
// Base Decision Schema
// ============================================================

const baseDecisionSchema = z.object({
  decisionType: z.enum([
    "ASK_QUESTION",
    "ASK_FOLLOW_UP",
    "ASK_CLARIFICATION",
    "INCREASE_DIFFICULTY",
    "DECREASE_DIFFICULTY",
    "START_CODING_TASK",
    "START_SYNTAX_TASK",
    "START_DEBUGGING_TASK",
    "START_SQL_TASK",
    "START_WRITTEN_TASK",
    "START_SYSTEM_DESIGN_TASK",
    "INVESTIGATE_RESUME_CLAIM",
    "END_INTERVIEW",
  ]),
  timestamp: z.date().default(() => new Date()),
  sessionId: z.string(),
});

// ============================================================
// Specific Decision Schemas
// ============================================================

// ASK_QUESTION - Ask a new interview question
export const askQuestionSchema = baseDecisionSchema.extend({
  decisionType: z.literal("ASK_QUESTION"),
  questionId: z.string(),
  questionType: z.enum(["technical", "non-technical", "coding", "sql", "system-design", "debugging"]),
  content: z.string(),
  difficulty: z.number().min(1).max(5).default(1.0),
  metadata: z.object({
    experienceLevel: z.enum(["entry", "mid", "senior", "lead"]).optional(),
    estimatedDurationMs: z.number().int().optional(),
  }).optional(),
});

// ASK_FOLLOW_UP - Ask a follow-up based on previous answer
export const askFollowUpSchema = baseDecisionSchema.extend({
  decisionType: z.literal("ASK_FOLLOW_UP"),
  previousAnswerId: z.string(),
  followUpReason: z.enum(["clarification", "depth", "confusion", "expansion"]),
  questionContent: z.string(),
  difficultyAdjustment: z.number().min(-0.5).max(0.5).default(0),
});

// ASK_CLARIFICATION - Ask for clarification on a specific claim
export const askClarificationSchema = baseDecisionSchema.extend({
  decisionType: z.literal("ASK_CLARIFICATION"),
  claimId: z.string(),
  unclearStatement: z.string(),
  proposedQuestion: z.string(),
  estimatedDurationMs: z.number().int(),
});

// INCREASE_DIFFICULTY - Increase question difficulty
export const increaseDifficultySchema = baseDecisionSchema.extend({
  decisionType: z.literal("INCREASE_DIFFICULTY"),
  currentDifficulty: z.number().min(1).max(5),
  targetDifficulty: z.number().min(1).max(5),
  justification: z.string(),
});

// DECREASE_DIFFICULTY - Decrease question difficulty
export const decreaseDifficultySchema = baseDecisionSchema.extend({
  decisionType: z.literal("DECREASE_DIFFICULTY"),
  currentDifficulty: z.number().min(1).max(5),
  targetDifficulty: z.number().min(1).max(5),
  justification: z.string(),
});

// START_CODING_TASK - Start a coding challenge
export const startCodingTaskSchema = baseDecisionSchema.extend({
  decisionType: z.literal("START_CODING_TASK"),
  questionId: z.string(),
  difficulty: z.number().min(1).max(5),
  estimatedDurationMs: z.number().int(),
  problemStatement: z.string(),
  metadata: z.object({
    allowedLanguages: z.array(z.string()).default(["javascript", "python", "typescript"]),
    requiresDatabase: z.boolean().default(false),
    requiresAPI: z.boolean().default(false),
  }).optional(),
});

// START_SYNTAX_TASK - Start a syntax output-prediction task
export const startSyntaxTaskSchema = baseDecisionSchema.extend({
  decisionType: z.literal("START_SYNTAX_TASK"),
  questionId: z.string(),
  codeSnippet: z.string(),
  expectedOutput: z.string(),
  language: z.enum(["javascript", "python", "typescript", "java", "go"]),
});

// START_DEBUGGING_TASK - Start a debugging challenge
export const startDebuggingTaskSchema = baseDecisionSchema.extend({
  decisionType: z.literal("START_DEBUGGING_TASK"),
  questionId: z.string(),
  codeSnippet: z.string(),
  expectedOutput: z.string().optional(),
  language: z.enum(["javascript", "python", "typescript", "java", "go"]),
});

// START_SQL_TASK - Start a SQL challenge
export const startSqlTaskSchema = baseDecisionSchema.extend({
  decisionType: z.literal("START_SQL_TASK"),
  questionId: z.string(),
  schemaDescription: z.string(),
  problemStatement: z.string(),
});

// START_SYSTEM_DESIGN_TASK - Start a system design task
export const startSystemDesignTaskSchema = baseDecisionSchema.extend({
  decisionType: z.literal("START_SYSTEM_DESIGN_TASK"),
  questionId: z.string(),
  problemStatement: z.string(),
  constraints: z.array(z.string()).default([]),
  criteria: z.array(z.string()).default([]),
});

// INVESTIGATE_RESUME_CLAIM - Investigate a resume claim
export const investigateResumeClaimSchema = baseDecisionSchema.extend({
  decisionType: z.literal("INVESTIGATE_RESUME_CLAIM"),
  claimId: z.string(),
  claimText: z.string(),
  reason: z.string(),
  evidenceRequired: z.enum(["none", "weak", "moderate", "strong"]),
});

// END_INTERVIEW - End the interview
export const endInterviewSchema = baseDecisionSchema.extend({
  decisionType: z.literal("END_INTERVIEW"),
  reason: z.enum([
    "minimum_coverage_achieved",
    "time_limit_reached",
    "candidate_withdrew",
    "technical_failure",
    "all_questions_exhausted",
  ]),
  overallScore: z.number().optional(),
  recommendedAction: z.string().optional(),
});

// ============================================================
// Interview State Schema
// ============================================================

export const interviewStateSchema = z.object({
  sessionId: z.string(),
  candidateId: z.string(),
  desiredRole: z.string(),
  experienceLevel: z.enum(["entry", "mid", "senior", "lead"]).default("mid"),
  currentDifficulty: z.number().min(1).max(5).default(1.0),
  status: z.enum(["pending", "in-progress", "paused", "completed", "terminated"]).default("pending"),

  // Content state
  currentQuestionId: z.string().optional(),
  askedQuestions: z.array(z.string()).default([]),
  answeredQuestions: z.array(z.string()).default([]),
  skippedQuestions: z.array(z.string()).default([]),

  // Content coverage
  technicalCoverage: z.number().min(0).max(100).default(0),
  hrBehavioralCoverage: z.number().min(0).max(100).default(0),
  practicalCoverage: z.number().min(0).max(100).default(0),
  communicationCoverage: z.number().min(0).max(100).default(0),

  // Resume claims
  resumeClaims: z.array(
    z.object({
      claimId: z.string(),
      claimText: z.string(),
      verificationLevel: z.enum(["none", "weak", "moderate", "strong"]).default("none"),
      investigated: z.boolean().default(false),
      evidenceLevel: z.enum(["none", "weak", "moderate", "strong"]).default("none"),
    })
  ).default([]),

  // Practical tasks
  practicalTasks: z.array(
    z.object({
      taskId: z.string(),
      taskType: z.enum(["coding", "sql", "system-design", "syntax", "debugging"]),
      completed: z.boolean().default(false),
      score: z.number().optional(),
    })
  ).default([]),

  // Timing
  startTime: z.date(),
  lastActivity: z.date(),
  timeLimitMs: z.number().int().optional(),
  elapsedMs: z.number().int().default(0),

  // Evaluation
  overallScore: z.number().optional(),
  evaluationComplete: z.boolean().default(false),
  evaluationResults: z.object({
    technical: z.number().optional(),
    hrBehavioral: z.number().optional(),
    practical: z.optional(),
    communication: z.number().optional(),
  }).default({}),
});

// ============================================================
// Orchestrator State
// ============================================================

export interface OrchestratorState {
  sessionId: string;
  candidateId: string;
  desiredRole: string;
  experienceLevel: "entry" | "mid" | "senior" | "lead";
  currentDifficulty: number;
  status: "pending" | "in-progress" | "paused" | "completed" | "terminated";
  currentQuestionId: string | null;
  askedQuestions: string[];
  answeredQuestions: string[];
  skippedQuestions: string[];
  technicalCoverage: number;
  hrBehavioralCoverage: number;
  practicalCoverage: number;
  communicationCoverage: number;
  resumeClaims: Array<{
    claimId: string;
    claimText: string;
    verificationLevel: "none" | "weak" | "moderate" | "strong";
    investigated: boolean;
    evidenceLevel: "none" | "weak" | "moderate" | "strong";
  }>;
  practicalTasks: Array<{
    taskId: string;
    taskType: "coding" | "sql" | "system-design" | "syntax" | "debugging";
    completed: boolean;
    score: number | null;
  }>;
  startTime: Date;
  lastActivity: Date;
  timeLimitMs: number | null;
  elapsedMs: number;
  overallScore: number | null;
  evaluationComplete: boolean;
  evaluationResults: {
    technical: number | null;
    hrBehavioral: number | null;
    practical: number | null;
    communication: number | null;
  };
}

// ============================================================
// Decision Result Schema
// ============================================================

export interface DecisionResult {
  decision: DecisionType;
  validated: boolean;
  reason?: string;
  data?: any;
}

// ============================================================
// Export Types
// ============================================================

export type {
  DecisionType,
  InterviewState,
  OrchestratorState,
  DecisionResult,
  askQuestionSchema,
  askFollowUpSchema,
  askClarificationSchema,
  increaseDifficultySchema,
  decreaseDifficultySchema,
  startCodingTaskSchema,
  startSyntaxTaskSchema,
  startDebuggingTaskSchema,
  startSqlTaskSchema,
  startSystemDesignTaskSchema,
  investigateResumeClaimSchema,
  endInterviewSchema,
  interviewStateSchema,
};

// Re-export the Zod schemas for use by the backend
export {
  baseDecisionSchema,
  askQuestionSchema,
  askFollowUpSchema,
  askClarificationSchema,
  increaseDifficultySchema,
  decreaseDifficultySchema,
  startCodingTaskSchema,
  startSyntaxTaskSchema,
  startDebuggingTaskSchema,
  startSqlTaskSchema,
  startSystemDesignTaskSchema,
  investigateResumeClaimSchema,
  endInterviewSchema,
  interviewStateSchema,
};