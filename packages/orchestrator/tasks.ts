// CalibQ Practical Assessment Engine - Task Definitions and Schemas
// All task types supported by the practical assessment engine

import { z } from "zod";

// ============================================================
// Language Enum
// ============================================================

export const languageSchema = z.enum([
  "javascript",
  "python",
  "typescript",
  "java",
  "go",
  "rust",
  "c",
  "c++",
  "c#",
  "sql",
  "solidity",
]);

export type Language = z.infer<typeof languageSchema>;

// ============================================================
// Task Type Enum
// ============================================================

export const taskTypeSchema = z.enum([
  "live-coding",
  "syntax-prediction",
  "debugging",
  "code-review",
  "sql-challenge",
  "api-implementation",
  "written-response",
  "multiple-choice",
  "system-design",
]);

export type TaskType = z.infer<typeof taskTypeSchema>;

// ============================================================
// Language-Specific Configuration
// ============================================================

const languageConfig: Record<string, { compiler: string; image: string; timeout: number; memoryLimit: number }> = {
  javascript: { compiler: "node", image: "node:18-alpine", timeout: 10000, memoryLimit: 256 },
  python: { compiler: "python", image: "python:3.11-slim", timeout: 10000, memoryLimit: 256 },
  typescript: { compiler: "ts-node", image: "node:18-alpine", timeout: 15000, memoryLimit: 256 },
  java: { compiler: "java", image: "eclipse-temurin:17-jre-alpine", timeout: 15000, memoryLimit: 256 },
  go: { compiler: "go", image: "golang:1.21-alpine", timeout: 10000, memoryLimit: 256 },
  rust: { compiler: "rust", image: "rust:1.70-alpine", timeout: 15000, memoryLimit: 256 },
  c: { compiler: "gcc", image: "gcc:13-alpine", timeout: 10000, memoryLimit: 256 },
  "c++": { compiler: "g++", image: "g++:13-alpine", timeout: 10000, memoryLimit: 256 },
  csharp: { compiler: "csc", image: "mcr.microsoft.com/dotnet/runtime:8.0", timeout: 15000, memoryLimit: 256 },
  sql: { compiler: "psql", image: "postgres:15-alpine", timeout: 30000, memoryLimit: 256 },
  solidity: { compiler: "solc", image: "paritytech/parity-dev:2.0", timeout: 30000, memoryLimit: 256 },
};

// ============================================================
// Base Task Schema
// ============================================================

const baseTaskSchema = z.object({
  taskId: z.string(),
  taskType: taskTypeSchema,
  language: languageSchema.optional(),
  difficulty: z.number().min(1).max(5).default(1.0),
  score: z.number().default(1.0),
  timeLimitMs: z.number().int().default(300000), // 5 minutes default
  dateCreated: z.date().default(() => new Date()),
  dateModified: z.date().default(() => new Date()),
  status: z.enum(["pending", "in-progress", "completed", "failed"]).default("pending"),
});

// ============================================================
// Specific Task Type Schemas
// ============================================================

// Live Coding Task
const liveCodeTaskSchema = baseTaskSchema.extend({
  taskType: z.literal("live-coding"),
  problemStatement: z.string(),
  starterCode: z.string().optional(),
  testCases: z.array(
    z.object({
      input: z.string(),
      expectedOutput: z.string(),
      hidden: z.boolean().default(false),
    })
  ),
  allowCustomTestCases: z.boolean().default(false),
});

// Syntax Prediction Task
const syntaxPredictionTaskSchema = baseTaskSchema.extend({
  taskType: z.literal("syntax-prediction"),
  codeSnippet: z.string(),
  expectedOutput: z.string(),
  language: languageSchema,
  distractors: z.array(z.string()).default([]),
});

// Debugging Task
const debuggingTaskSchema = baseTaskSchema.extend({
  taskType: z.literal("debugging"),
  codeSnippet: z.string(),
  bugDescription: z.string(),
  language: languageSchema,
  testCases: z.array(
    z.object({
      input: z.string(),
      expectedOutput: z.string().optional(),
    })
  ),
});

// Code Review Task
const codeReviewTaskSchema = baseTaskSchema.extend({
  taskType: z.literal("code-review"),
  codeSnippet: z.string(),
  reviewCriteria: z.array(z.string()).default(["correctness", "readability", "performance", "security"]),
  expectedFindings: z.array(z.string()).default([]),
});

// SQL Challenge Task
const sqlChallengeSchema = baseTaskSchema.extend({
  taskType: z.literal("sql-challenge"),
  schemaDescription: z.string(),
  problemStatement: z.string(),
  testCases: z.array(
    z.object({
      input: z.string(),
      expectedOutput: z.string(),
    })
  ),
  setupSql: z.string().optional(),
});

// API Implementation Task
const apiImplementationSchema = baseTaskSchema.extend({
  taskType: z.literal("api-implementation"),
  problemStatement: z.string(),
  requirements: z.array(z.string()),
  expectedEndpoints: z.array(
    z.object({
      method: z.enum(["GET", "POST", "PUT", "DELETE"]),
      path: z.string(),
      description: z.string(),
    })
  ),
  databaseModel: z.object({
    name: z.string(),
    fields: z.array(
      z.object({
        name: z.string(),
        type: z.string(),
      })
    ),
  }).optional(),
});

// Written Response Task
const writtenResponseSchema = baseTaskSchema.extend({
  taskType: z.literal("written-response"),
  prompt: z.string(),
  wordLimit: z.number().int().default(500),
  evaluationCriteria: z.array(z.string()).default(["clarity", "relevance", "depth", "grammar"]),
});

// Multiple Choice Task
const multipleChoiceSchema = baseTaskSchema.extend({
  taskType: z.literal("multiple-choice"),
  question: z.string(),
  options: z.array(
    z.object({
      text: z.string(),
      isCorrect: z.boolean(),
    })
  ),
  correctAnswerCount: z.number().int().default(1),
  explanation: z.string().optional(),
});

// System Design Task
const systemDesignSchema = baseTaskSchema.extend({
  taskType: z.literal("system-design"),
  problemStatement: z.string(),
  constraints: z.array(z.string()).default([]),
  criteria: z.array(z.string()).default(["scalability", "reliability", "efficiency", "security"]),
  components: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      technology: z.string(),
    })
  ).default([]),
});

// ============================================================
// Task Submission Schema
// ============================================================

const submissionSchema = z.object({
  taskId: z.string(),
  candidateId: z.string(),
  code: z.string().optional(),
  language: languageSchema.optional(),
  output: z.string().optional(),
  score: z.number().optional(),
  feedback: z.string().optional(),
  executionTimeMs: z.number().int().optional(),
  memoryUsedMb: z.number().int().optional(),
  status: z.enum(["pending", "running", "completed", "failed", "timeout"]).default("pending"),
  testCaseResults: z.array(
    z.object({
      input: z.string(),
      expectedOutput: z.string(),
      actualOutput: z.string(),
      passed: z.boolean(),
    })
  ).default([]),
  submittedAt: z.date().default(() => new Date()),
});

// ============================================================
// Export Types and Schemas
// ============================================================

export type {
  Language,
  TaskType,
  LanguageConfig,
  LiveCodeTask,
  SyntaxPredictionTask,
  DebuggingTask,
  CodeReviewTask,
  SqlChallengeTask,
  ApiImplementationTask,
  WrittenResponseTask,
  MultipleChoiceTask,
  SystemDesignTask,
  Submission,
  baseTaskSchema,
  liveCodeTaskSchema,
  syntaxPredictionTaskSchema,
  debuggingTaskSchema,
  codeReviewTaskSchema,
  sqlChallengeSchema,
  apiImplementationSchema,
  writtenResponseSchema,
  multipleChoiceSchema,
  systemDesignSchema,
  submissionSchema,
};

// Export type guards
export function isLiveCodeTask(task: any): task is LiveCodeTask {
  return task.taskType === "live-coding";
}

export function isSyntaxPredictionTask(task: any): any is SyntaxPredictionTask {
  return task.taskType === "syntax-prediction";
}

export function isDebuggingTask(task: any): any is DebuggingTask {
  return task.taskType === "debugging";
}

export function isCodeReviewTask(task: any): any is CodeReviewTask {
  return task.taskType === "code-review";
}

export function isSqlChallengeTask(task: any): any is SqlChallengeTask {
  return task.taskType === "sql-challenge";
}

export function isApiImplementationTask(task: any): any is ApiImplementationTask {
  return task.taskType === "api-implementation";
}

export function isWrittenResponseTask(task: any): any is WrittenResponseTask {
  return task.taskType === "written-response";
}

export function isMultipleChoiceTask(task: any): any is MultipleChoiceTask {
  return task.taskType === "multiple-choice";
}

export function isSystemDesignTask(task: any): any is SystemDesignTask {
  return task.taskType === "system-design";
}
