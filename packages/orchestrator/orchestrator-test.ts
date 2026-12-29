// CalibQ Orchestrator Tests
// Tests for decision transitions and interview-state consistency

import { describe, it, expect, beforeEach } from "node:test";
import { Orchestrator, type OrchestratorState, type DecisionResult, type DecisionType } from "./orchestrator";

describe("Orchestrator - Interview State Consistency", () => {
  let orchestrator: Orchestrator;

  beforeEach(() => {
    orchestrator = new Orchestrator({
      candidateId: "candidate-123",
      desiredRole: "Software Engineer",
    });
  });

  describe("Initial State", () => {
    it("should have correct initial state", () => {
      const state = orchestrator.getState();

      expect(state.sessionId).toBeDefined();
      expect(state.candidateId).toBe("candidate-123");
      expect(state.desiredRole).toBe("Software Engineer");
      expect(state.experienceLevel).toBe("mid");
      expect(state.currentDifficulty).toBe(1.0);
      expect(state.status).toBe("pending");
      expect(state.currentQuestionId).toBeNull();
      expect(state.askedQuestions.length).toBe(0);
      expect(state.answeredQuestions.length).toBe(0);
      expect(state.elapsedMs).toBe(0);
    });
  });

  describe("Decision Processing", () => {
    beforeEach(() => {
      // Reset state for each test
      orchestrator = new Orchestrator({
        candidateId: "candidate-123",
        desiredRole: "Software Engineer",
      });
    });

    it("should process ASK_QUESTION decision", () => {
      const result = orchestrator.processDecision({
        decisionType: "ASK_QUESTION",
        questionId: "q1",
        questionType: "technical",
        content: "Tell me about your experience with JavaScript",
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("ASK_QUESTION");
      expect(orchestrator.getState().askedQuestions).toContain("q1");
      expect(orchestrator.getState().currentQuestionId).toBe("q1");
    });

    it("should reject ASK_QUESTION for already-asked question", () => {
      // First ask the question
      orchestrator.processDecision({
        decisionType: "ASK_QUESTION",
        questionId: "q1",
        questionType: "technical",
        content: "Test question",
      });

      // Try to ask the same question again
      const result = orchestrator.processDecision({
        decisionType: "ASK_QUESTION",
        questionId: "q1",
        questionType: "technical",
        content: "Test question",
      });

      expect(result.validated).toBe(false);
      expect(result.reason).toBe("Question already asked");
    });

    it("should process END_INTERVIEW decision", () => {
      const result = orchestrator.processDecision({
        decisionType: "END_INTERVIEW",
        reason: "minimum_coverage_achieved",
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("END_INTERVIEW");
      expect(orchestrator.getState().status).toBe("completed");
      expect(orchestrator.getState().evaluationComplete).toBe(true);
    });

    it("should reject END_INTERVIEW with invalid reason", () => {
      const result = orchestrator.processDecision({
        decisionType: "END_INTERVIEW",
        reason: "invalid_reason",
      });

      expect(result.validated).toBe(false);
      expect(result.reason).toContain("Invalid end reason");
    });

    it("should process INCREASE_DIFFICULTY decision", () => {
      const result = orchestrator.processDecision({
        decisionType: "INCREASE_DIFFICULTY",
        currentDifficulty: 1.0,
        targetDifficulty: 2,
        justification: "Candidate demonstrated strong understanding",
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("INCREASE_DIFFICULTY");
      expect(orchestrator.getState().currentDifficulty).toBe(2.0);
    });

    it("should process DECREASE_DIFFICULTY decision", () => {
      // First increase difficulty
      orchestrator.processDecision({
        decisionType: "INCREASE_DIFFICULTY",
        currentDifficulty: 1.0,
        targetDifficulty: 2,
        justification: "Test",
      });

      // Now decrease
      const result = orchestrator.processDecision({
        decisionType: "DECREASE_DIFFICULTY",
        currentDifficulty: 2.0,
        targetDifficulty: 1,
        justification: "Test",
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("DECREASE_DIFFICULTY");
      expect(orchestrator.getState().currentDifficulty).toBe(1.0);
    });

    it("should process START_CODING_TASK decision", () => {
      const result = orchestrator.processDecision({
        decisionType: "START_CODING_TASK",
        questionId: "coding-1",
        difficulty: 2,
        problemStatement: "Write a function that reverses a string",
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("START_CODING_TASK");
      expect(orchestrator.getState().practicalTasks).toHaveLength(1);
      expect(orchestrator.getState().practicalTasks[0].taskType).toBe("coding");
    });

    it("should process START_SYNTAX_TASK decision", () => {
      const result = orchestrator.processDecision({
        decisionType: "START_SYNTAX_TASK",
        questionId: "syntax-1",
        codeSnippet: "function add(a, b) { return a + b; }",
        expectedOutput: "3",
        language: "javascript",
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("START_SYNTAX_TASK");
      expect(orchestrator.getState().practicalTasks).toHaveLength(1);
      expect(orchestrator.getState().practicalTasks[0].taskType).toBe("syntax");
    });

    it("should process START_SQL_TASK decision", () => {
      const result = orchestrator.processDecision({
        decisionType: "START_SQL_TASK",
        questionId: "sql-1",
        schemaDescription: "Users table with id, name, email columns",
        problemStatement: "Write a query to find users with email containing '@example.com'",
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("START_SQL_TASK");
      expect(orchestrator.getState().practicalTasks).toHaveLength(1);
      expect(orchestrator.getState().practicalTasks[0].taskType).toBe("sql");
    });

    it("should process START_SYSTEM_DESIGN_TASK decision", () => {
      const result = orchestrator.processDecision({
        decisionType: "START_SYSTEM_DESIGN_TASK",
        questionId: "system-1",
        problemStatement: "Design a URL shortener service",
        constraints: ["Must support 1000 RPS", "Must be highly available"],
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("START_SYSTEM_DESIGN_TASK");
      expect(orchestrator.getState().practicalTasks).toHaveLength(1);
      expect(orchestrator.getState().practicalTasks[0].taskType).toBe("system-design");
    });

    it("should process INVESTIGATE_RESUME_CLAIM decision", () => {
      // First add a resume claim
      orchestrator = new Orchestrator({
        candidateId: "candidate-123",
        desiredRole: "Software Engineer",
        resumeClaims: [
          {
            claimId: "claim-1",
            claimText: "5 years of JavaScript experience",
            verificationLevel: "none",
          },
        ],
      });

      const result = orchestrator.processDecision({
        decisionType: "INVESTIGATE_RESUME_CLAIM",
        claimId: "claim-1",
        reason: "Verify JavaScript experience",
        evidenceRequired: "moderate",
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("INVESTIGATE_RESUME_CLAIM");

      // Check that the claim was marked as investigated
      const state = orchestrator.getState();
      const claim = state.resumeClaims.find((c) => c.claimId === "claim-1");
      expect(claim).toBeDefined();
      expect(claim?.investigated).toBe(true);
      expect(claim?.evidenceLevel).toBe("moderate");
    });

    it("should process END_INTERVIEW decision and set completed status", () => {
      const result = orchestrator.processDecision({
        decisionType: "END_INTERVIEW",
        reason: "minimum_coverage_achieved",
      });

      expect(result.validated).toBe(true);
      expect(result.decision).toBe("END_INTERVIEW");
      expect(orchestrator.getState().status).toBe("completed");
      expect(orchestrator.getState().evaluationComplete).toBe(true);
      expect(orchestrator.getState().overallScore).toBeDefined();
    });
  });

  describe("Interview State Consistency", () => {
    it("should maintain state consistency across multiple decisions", () => {
      // Ask a question
      orchestrator.processDecision({
        decisionType: "ASK_QUESTION",
        questionId: "q1",
        questionType: "technical",
        content: "Test question",
      });

      // Answer the question (mark as answered)
      orchestrator.getState().answeredQuestions.push("q1");

      // Increase difficulty
      orchestrator.processDecision({
        decisionType: "INCREASE_DIFFICULTY",
        currentDifficulty: 1.0,
        targetDifficulty: 2,
        justification: "Test",
      });

      // Check state consistency
      const state = orchestrator.getState();

      expect(state.askedQuestions).toContain("q1");
      expect(state.currentDifficulty).toBe(2.0);
      expect(state.elapsedMs).toBeGreaterThan(0);
    });

    it("should track elapsed time correctly", () => {
      // Ask a question (this records the elapsed time)
      orchestrator.processDecision({
        decisionType: "ASK_QUESTION",
        questionId: "q1",
        questionType: "technical",
        content: "Test question",
      });

      const state = orchestrator.getState();
      expect(state.elapsedMs).toBeGreaterThan(0);
      expect(state.elapsedMs).toBeLessThan(2000); // Should be under 2 seconds
    });

    it("should track time limit correctly", () => {
      orchestrator = new Orchestrator({
        candidateId: "candidate-123",
        desiredRole: "Software Engineer",
        timeLimitMs: 60000, // 1 minute
      });

      // Simulate elapsed time
      orchestrator.getState().elapsedMs = 60000;

      expect(orchestrator.isTimeLimitExceeded()).toBe(true);

      // Reset and test under limit
      orchestrator.getState().elapsedMs = 30000;
      expect(orchestrator.isTimeLimitExceeded()).toBe(false);
    });

    it("should maintain resume claims consistency", () => {
      orchestrator = new Orchestrator({
        candidateId: "candidate-123",
        desiredRole: "Software Engineer",
        resumeClaims: [
          {
            claimId: "claim-1",
            claimText: "5 years of JavaScript experience",
            verificationLevel: "none",
          },
        ],
      });

      // Investigate the claim
      orchestrator.processDecision({
        decisionType: "INVESTIGATE_RESUME_CLAIM",
        claimId: "claim-1",
        reason: "Verify JavaScript experience",
        evidenceRequired: "moderate",
      });

      const state = orchestrator.getState();
      const claim = state.resumeClaims.find((c) => c.claimId === "claim-1");

      expect(claim).toBeDefined();
      expect(claim?.investigated).toBe(true);
      expect(claim?.evidenceLevel).toBe("moderate");
    });

    it("should maintain practical tasks consistency", () => {
      orchestrator = new Orchestrator({
        candidateId: "candidate-123",
        desiredRole: "Software Engineer",
      });

      // Add a coding task
      orchestrator.processDecision({
        decisionType: "START_CODING_TASK",
        questionId: "coding-1",
        difficulty: 2,
        problemStatement: "Write a function",
      });

      const state = orchestrator.getState();
      expect(state.practicalTasks).toHaveLength(1);
      expect(state.practicalTasks[0].taskType).toBe("coding");
      expect(state.practicalTasks[0].completed).toBe(false);
      expect(state.practicalTasks[0].score).toBeNull();
    });
  });
});
