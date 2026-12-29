/* AI Contracts for CalibQ Interview Orchestration */

import { z } from "zod";

// Question request contract
export const questionRequestSchema = z.object({
  interviewId: z.number(),
  desiredRole: z.string(),
  currentDifficulty: z.number(),
  questionType: z.enum(["technical", "non-technical", "coding", "sql", "system-design", "debugging"]),
  metadata: z.object({}).optional(),
});

// Question response contract
export const questionResponseSchema = z.object({
  id: z.number(),
  type: z.string(),
  content: z.string(),
  difficulty: z.number(),
  metadata: z.object({}).optional(),
  explanation: z.string().optional(),
});

// Answer submission contract
export const answerSubmissionSchema = z.object({
  interviewId: z.number(),
  questionId: z.number(),
  answerText: z.string().optional(),
  code: z.string().optional(),
  language: z.string().optional(),
});

// Assessment contract
export const assessmentSchema = z.object({
  interviewId: z.number(),
  overallScore: z.number(),
  criteriaScores: z.record(z.number()),
  status: z.enum(["pending", "completed"]),
  generatedAt: z.date().optional(),
});

// Difficulty adjustment contract
export const difficultyAdjustmentSchema = z.object({
  interviewId: z.number(),
  newDifficulty: z.number(),
});

// Claim verification contract
export const claimVerificationSchema = z.object({
  resumeId: z.number(),
  claimText: z.string(),
  verified: z.boolean(),
  evidenceLevel: z.enum(["none", "weak", "moderate", "strong"]),
});
