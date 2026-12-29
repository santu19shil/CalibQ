import { z } from "zod";

// User schemas
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  name: z.string().optional(),
  role: z.enum(["candidate", "recruiter", "admin"]),
  createdAt: z.date(),
  updatedAt: z.date().optional(),
});

export type User = z.infer<typeof userSchema>;

export const insertUserSchema = userSchema.omit({ id: true, createdAt: true });

export type InsertUser = z.infer<typeof insertUserSchema>;

// Interview schemas
export const interviewStatusSchema = z.enum(["pending", "in-progress", "completed", "paused"]);
export type InterviewStatus = z.infer<typeof interviewStatusSchema>;

export const interviewSchema = z.object({
  id: z.number(),
  candidateId: z.number(),
  desiredRole: z.string(),
  status: interviewStatusSchema,
  difficulty: z.number(),
  maxDuration: z.number().int().optional(),
  startedAt: z.date().optional(),
  completedAt: z.date().optional(),
  createdAt: z.date(),
});

export type Interview = z.infer<typeof interviewSchema>;

export const insertInterviewSchema = interviewSchema.omit({ id: true, createdAt: true });

export type InsertInterview = z.infer<typeof insertInterviewSchema>;

// Resume schemas
export const resumeSchema = z.object({
  id: z.number(),
  userId: z.number(),
  filePath: z.string(),
  originalName: z.string(),
  parsedData: z.any().optional(),
  createdAt: z.date(),
});

export type Resume = z.infer<typeof resumeSchema>;

export const insertResumeSchema = resumeSchema.omit({ id: true, createdAt: true });

export type InsertResume = z.infer<typeof insertResumeSchema>;

// Answer schemas
export const candidateAnswerSchema = z.object({
  id: z.number(),
  interviewId: z.number(),
  questionId: z.number(),
  answerText: z.string().optional(),
  code: z.string().optional(),
  language: z.string().optional(),
  score: z.number().optional(),
  feedback: z.string().optional(),
  startedAt: z.date().optional(),
  completedAt: z.date().optional(),
});

export type CandidateAnswer = z.infer<typeof candidateAnswerSchema>;

export const insertCandidateAnswerSchema = candidateAnswerSchema.omit({ id: true, startedAt: true, completedAt: true });

export type InsertCandidateAnswer = z.infer<typeof insertCandidateAnswerSchema>;
