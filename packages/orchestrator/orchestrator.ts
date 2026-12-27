// CalibQ Central AI Orchestrator
// The single intelligence layer controlling the entire interview.
// Does NOT control the database directly - backend validates every decision.

import { z } from "zod";
import {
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
  type DecisionType,
  type DecisionResult,
  type OrchestratorState,
  type askQuestionSchema,
  type askFollowUpSchema,
  type askClarificationSchema,
  type increaseDifficultySchema,
  type decreaseDifficultySchema,
  type startCodingTaskSchema,
  type startSyntaxTaskSchema,
  type startDebuggingTaskSchema,
  type startSqlTaskSchema,
  type startSystemDesignSchema,
  type investigateResumeClaimSchema,
  type endInterviewSchema,
} from "./schemas";

// ============================================================
// Orchestrator Class
// ============================================================

export class Orchestrator {
  private state: OrchestratorState;

  constructor(initialState: Partial<OrchestratorState> = {}) {
    // Initialize state with defaults
    this.state = {
      sessionId: initialState.sessionId || crypto.randomUUID(),
      candidateId: initialState.candidateId || "",
      desiredRole: initialState.desiredRole || "Software Engineer",
      experienceLevel: initialState.experienceLevel || "mid",
      currentDifficulty: 1.0,
      status: "pending",
      currentQuestionId: null,
      askedQuestions: [],
      answeredQuestions: [],
      skippedQuestions: [],
      technicalCoverage: 0,
      hrBehavioralCoverage: 0,
      practicalCoverage: 0,
      communicationCoverage: 0,
      resumeClaims: [],
      practicalTasks: [],
      startTime: new Date(),
      lastActivity: new Date(),
      timeLimitMs: undefined,
      elapsedMs: 0,
      overallScore: undefined,
      evaluationComplete: false,
      evaluationResults: {
        technical: undefined,
        hrBehavioral: undefined,
        practical: undefined,
        communication: undefined,
      },
    };
  }

  // Get current state (copy to prevent external mutation)
  getState(): OrchestratorState {
    return JSON.parse(JSON.stringify(this.state));
  }

  // Get current question ID
  getCurrentQuestionId(): string | null {
    return this.state.currentQuestionId;
  }

  // Get asked questions
  getAskedQuestions(): string[] {
    return [...this.state.askedQuestions];
  }

  // Get answered questions
  getAnsweredQuestions(): string[] {
    return [...this.state.answeredQuestions];
  }

  // Check if question was asked
  wasAsked(questionId: string): boolean {
    return this.state.askedQuestions.includes(questionId);
  }

  // Get elapsed time in seconds
  getElapsedSeconds(): number {
    return Math.round(this.state.elapsedMs / 1000);
  }

  // Check if time limit exceeded
  isTimeLimitExceeded(): boolean {
    if (!this.state.timeLimitMs) return false;
    return this.state.elapsedMs >= this.state.timeLimitMs;
  }

  // Process a decision from the LLM
  processDecision(decision: any): DecisionResult {
    // Step 1: Validate the decision using the base schema
    let validated: any;
    try {
      validated = baseDecisionSchema.parse(decision);
    } catch (error) {
      return {
        decision: "END_INTERVIEW",
        validated: false,
        reason: `Invalid decision format: ${error.message}`,
      };
    }

    // Step 2: Route to the appropriate handler based on decision type
    let result: DecisionResult = { decision: validated.decisionType, validated: true };

    switch (validated.decisionType) {
      case "ASK_QUESTION": {
        const parsed = askQuestionSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "ASK_QUESTION",
            validated: false,
            reason: `Invalid ASK_QUESTION: ${parsed.error.message}`,
          };
        }

        this.handleAskQuestion(parsed.data);
        break;
      }

      case "ASK_FOLLOW_UP": {
        const parsed = askFollowUpSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "ASK_FOLLOW_UP",
            validated: false,
            reason: `Invalid ASK_FOLLOW_UP: ${parsed.error.message}`,
          };
        }

        this.handleAskFollowUp(parsed.data);
        break;
      }

      case "ASK_CLARIFICATION": {
        const parsed = askClarificationSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "ASK_CLARIFICATION",
            validated: false,
            reason: `Invalid ASK_CLARIFICATION: ${parsed.error.message}`,
          };
        }

        this.handleAskClarification(parsed.data);
        break;
      }

      case "INCREASE_DIFFICULTY": {
        const parsed = increaseDifficultySchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "INCREASE_DIFFICULTY",
            validated: false,
            reason: `Invalid INCREASE_DIFFICULTY: ${parsed.error.message}`,
          };
        }

        this.handleIncreaseDifficulty(parsed.data);
        break;
      }

      case "DECREASE_DIFFICULTY": {
        const parsed = decreaseDifficultySchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "DECREASE_DIFFICULTY",
            validated: false,
            reason: `Invalid DECREASE_DIFFICULTY: ${parsed.error.message}`,
          };
        }

        this.handleDecreaseDifficulty(parsed.data);
        break;
      }

      case "START_CODING_TASK": {
        const parsed = startCodingTaskSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "START_CODING_TASK",
            validated: false,
            reason: `Invalid START_CODING_TASK: ${parsed.error.message}`,
          };
        }

        this.handleStartCodingTask(parsed.data);
        break;
      }

      case "START_SYNTAX_TASK": {
        const parsed = startSyntaxTaskSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "START_SYNTAX_TASK",
            validated: false,
            reason: `Invalid START_SYNTAX_TASK: ${parsed.error.message}`,
          };
        }

        this.handleStartSyntaxTask(parsed.data);
        break;
      }

      case "START_DEBUGGING_TASK": {
        const parsed = startDebuggingTaskSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "START_DEBUGGING_TASK",
            validated: false,
            reason: `Invalid START_DEBUGGING_TASK: ${parsed.error.message}`,
          };
        }

        this.handleStartDebuggingTask(parsed.data);
        break;
      }

      case "START_SQL_TASK": {
        const parsed = startSqlTaskSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "START_SQL_TASK",
            validated: false,
            reason: `Invalid START_SQL_TASK: ${parsed.error.message}`,
          };
        }

        this.handleStartSqlTask(parsed.data);
        break;
      }

      case "START_SYSTEM_DESIGN_TASK": {
        const parsed = startSystemDesignTaskSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "START_SYSTEM_DESIGN_TASK",
            validated: false,
            reason: `Invalid START_SYSTEM_DESIGN_TASK: ${parsed.error.message}`,
          };
        }

        this.handleStartSystemDesignTask(parsed.data);
        break;
      }

      case "INVESTIGATE_RESUME_CLAIM": {
        const parsed = investigateResumeClaimSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "INVESTIGATE_RESUME_CLAIM",
            validated: false,
            reason: `Invalid INVESTIGATE_RESUME_CLAIM: ${parsed.error.message}`,
          };
        }

        this.handleInvestigateResumeClaim(parsed.data);
        break;
      }

      case "END_INTERVIEW": {
        const parsed = endInterviewSchema.safeParse(validated);
        if (!parsed.success) {
          return {
            decision: "END_INTERVIEW",
            validated: false,
            reason: `Invalid END_INTERVIEW: ${parsed.error.message}`,
          };
        }

        this.handleEndInterview(parsed.data);
        break;
      }

      default:
        return {
          decision: validated.decisionType,
          validated: false,
          reason: `Unknown decision type: ${validated.decisionType}`,
        };
    }

    // Update last activity timestamp
    this.state.lastActivity = new Date();

    return result;
  }

  // ============================================================
  // Decision Handlers
  // ============================================================

  private handleAskQuestion(parsed: any): DecisionResult {
    // Validate that we haven't asked this question before
    if (this.state.askedQuestions.includes(parsed.questionId)) {
      return {
        decision: "ASK_QUESTION",
        validated: false,
        reason: "Question already asked",
      };
    }

    // Update state
    this.state.askedQuestions.push(parsed.questionId);
    this.state.currentQuestionId = parsed.questionId;
    this.state.elapsedMs = new Date().getTime() - this.state.startTime.getTime();

    return {
      decision: "ASK_QUESTION",
      validated: true,
      data: {
        questionId: parsed.questionId,
        questionType: parsed.questionType,
        content: parsed.content,
        difficulty: parsed.difficulty,
        metadata: parsed.metadata,
      },
    };
  }

  private handleAskFollowUp(parsed: any): DecisionResult {
    // Validate the previous answer exists
    if (!this.state.answeredQuestions.includes(parsed.previousAnswerId)) {
      return {
        decision: "ASK_FOLLOW_UP",
        validated: false,
        reason: "Previous answer not found",
      };
    }

    // Update state
    this.state.askedQuestions.push(`follow-up-${parsed.previousAnswerId}`);

    return {
      decision: "ASK_FOLLOW_UP",
      validated: true,
      data: {
        followUpReason: parsed.followUpReason,
        questionContent: parsed.questionContent,
        difficultyAdjustment: parsed.difficultyAdjustment,
      },
    };
  }

  private handleAskClarification(parsed: any): DecisionResult {
    // Validate the claim exists in the resume claims
    const claimExists = this.state.resumeClaims.some(
      (c) => c.claimId === parsed.claimId
    );

    if (!claimExists) {
      return {
        decision: "ASK_CLARIFICATION",
        validated: false,
        reason: "Claim not found in resume",
      };
    }

    // Update state - mark claim as investigated
    this.state.resumeClaims = this.state.resumeClaims.map((c) =>
      c.claimId === parsed.claimId
        ? { ...c, investigated: true, evidenceLevel: parsed.evidenceRequired }
        : c
    );

    return {
      decision: "ASK_CLARIFICATION",
      validated: true,
      data: {
        proposedQuestion: parsed.proposedQuestion,
      },
    };
  }

  private handleIncreaseDifficulty(parsed: any): DecisionResult {
    // Validate current difficulty
    if (parsed.currentDifficulty < 1 || parsed.currentDifficulty > 5) {
      return {
        decision: "INCREASE_DIFFICULTY",
        validated: false,
        reason: "Invalid current difficulty",
      };
    }

    // Increase difficulty by 0.5 or to target, whichever is less
    const newDifficulty = Math.min(5, parsed.currentDifficulty + 0.5);

    this.state.currentDifficulty = newDifficulty;

    return {
      decision: "INCREASE_DIFFICULTY",
      validated: true,
      data: {
        targetDifficulty: newDifficulty,
        justification: parsed.justification,
      },
    };
  }

  private handleDecreaseDifficulty(parsed: any): DecisionResult {
    // Validate current difficulty
    if (parsed.currentDifficulty < 1 || parsed.currentDifficulty > 5) {
      return {
        decision: "DECREASE_DIFFICULTY",
        validated: false,
        reason: "Invalid current difficulty",
      };
    }

    // Decrease difficulty by 0.5 or to target, whichever is greater
    const newDifficulty = Math.max(1, parsed.currentDifficulty - 0.5);

    this.state.currentDifficulty = newDifficulty;

    return {
      decision: "DECREASE_DIFFICULTY",
      validated: true,
      data: {
        targetDifficulty: newDifficulty,
        justification: parsed.justification,
      },
    };
  }

  private handleStartCodingTask(parsed: any): DecisionResult {
    // Validate difficulty
    if (parsed.difficulty < 1 || parsed.difficulty > 5) {
      return {
        decision: "START_CODING_TASK",
        validated: false,
        reason: "Invalid difficulty",
      };
    }

    // Add a coding task to the practical tasks
    const newTask: any = {
      taskId: crypto.randomUUID(),
      taskType: "coding",
      completed: false,
      score: null,
    };

    // Add difficulty info
    // (in a full implementation, we'd store the difficulty separately)

    this.state.practicalTasks.push({
      ...newTask,
      taskType: "coding",
    });

    return {
      decision: "START_CODING_TASK",
      validated: true,
      data: {
        taskId: newTask.taskId,
        difficulty: parsed.difficulty,
        problemStatement: parsed.problemStatement,
        metadata: parsed.metadata,
      },
    };
  }

  private handleStartSyntaxTask(parsed: any): DecisionResult {
    // Add a syntax task
    const newTask: any = {
      taskId: crypto.randomUUID(),
      taskType: "syntax",
      completed: false,
      score: null,
    };

    this.state.practicalTasks.push({
      ...newTask,
      taskType: "syntax",
    });

    return {
      decision: "START_SYNTAX_TASK",
      validated: true,
      data: {
        taskId: newTask.taskId,
        codeSnippet: parsed.codeSnippet,
        expectedOutput: parsed.expectedOutput,
        language: parsed.language,
      },
    };
  }

  private handleStartDebuggingTask(parsed: any): DecisionResult {
    const newTask: any = {
      taskId: crypto.randomUUID(),
      taskType: "debugging",
      completed: false,
      score: null,
    };

    this.state.practicalTasks.push({
      ...newTask,
      taskType: "debugging",
    });

    return {
      decision: "START_DEBUGGING_TASK",
      validated: true,
      data: {
        taskId: newTask.taskId,
        codeSnippet: parsed.codeSnippet,
        expectedOutput: parsed.expectedOutput?.length ? parsed.expectedOutput : undefined,
        language: parsed.language,
      },
    };
  }

  private handleStartSqlTask(parsed: any): DecisionResult {
    const newTask: any = {
      taskId: crypto.randomUUID(),
      taskType: "sql",
      completed: false,
      score: null,
    };

    this.state.practicalTasks.push({
      ...newTask,
      taskType: "sql",
    });

    return {
      decision: "START_SQL_TASK",
      validated: true,
      data: {
        taskId: newTask.taskId,
        schemaDescription: parsed.schemaDescription,
        problemStatement: parsed.problemStatement,
      },
    };
  }

  private handleStartSystemDesignTask(parsed: any): DecisionResult {
    const newTask: any = {
      taskId: crypto.randomUUID(),
      taskType: "system-design",
      completed: false,
      score: null,
    };

    this.state.practicalTasks.push({
      ...newTask,
      taskType: "system-design",
    });

    return {
      decision: "START_SYSTEM_DESIGN_TASK",
      validated: true,
      data: {
        taskId: newTask.taskId,
        problemStatement: parsed.problemStatement,
        constraints: parsed.constraints,
        criteria: parsed.criteria,
      },
    };
  }

  private handleInvestigateResumeClaim(parsed: any): DecisionResult {
    // Mark the claim as investigated and set evidence level
    this.state.resumeClaims = this.state.resumeClaims.map((c) =>
      c.claimId === parsed.claimId
        ? { ...c, investigated: true, evidenceLevel: parsed.evidenceRequired }
        : c
    );

    return {
      decision: "INVESTIGATE_RESUME_CLAIM",
      validated: true,
      data: {
        evidenceLevel: parsed.evidenceRequired,
      },
    };
  }

  private handleEndInterview(parsed: any): DecisionResult {
    const reason = parsed.reason;

    // Validate reason
    const validReasons = [
      "minimum_coverage_achieved",
      "time_limit_reached",
      "candidate_withdrew",
      "technical_failure",
      "all_questions_exhausted",
    ];

    if (!validReasons.includes(reason)) {
      return {
        decision: "END_INTERVIEW",
        validated: false,
        reason: `Invalid end reason: ${reason}`,
      };
    }

    this.state.status = "completed";
    this.state.evaluationComplete = true;

    // Calculate overall score if we have coverage data
    if (this.state.technicalCoverage > 0 || this.state.hrBehavioralCoverage > 0) {
      this.state.overallScore = this.calculateOverallScore();
    }

    this.state.evaluationComplete = true;

    return {
      decision: "END_INTERVIEW",
      validated: true,
      data: {
        reason,
        overallScore: this.state.overallScore,
      },
    };
  }

  // Calculate overall score from coverage percentages
  private calculateOverallScore(): number {
    const weights = {
      technical: 0.4,
      hrBehavioral: 0.3,
      practical: 0.2,
      communication: 0.1,
    };

    const technical = this.state.technicalCoverage / 100 * weights.technical * 100;
    const hrBehavioral = this.state.hrBehavioralCoverage / 100 * weights.hrBehavioral * 100;
    const practical = this.state.practicalCoverage / 100 * weights.practical * 100;
    const communication = this.state.communicationCoverage / 100 * weights.communication * 100;

    return Math.round(technical + hrBehavioral + practical + communication);
  }
}

// ============================================================
// Export
// ============================================================

export { Orchestrator };
export type { OrchestratorState, DecisionResult, DecisionType };