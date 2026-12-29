import axios, { type AxiosInstance, type AxiosError, type AxiosRequestConfig } from "axios";

export interface OpenRouterApiKeyError {
  name: "Invalid API Key";
  message: "The provided API key is invalid. Please check your OPENROUTER_API_KEY.";
}

export interface OpenRouterInsufficientCreditsError {
  name: "Insufficient Credits";
  message: "Your OpenRouter account does not have sufficient credits. Please top up your account.";
}

export interface OpenRouterRateLimitError {
  name: "Rate Limit Exceeded";
  message: "Too many requests. Please wait a moment and try again.";
}

export interface OpenRouterModelUnavailableError {
  name: "Model Unavailable";
  message: "The requested model is unavailable. Please check OPENROUTER_MODEL and try again.";
}

export type OpenRouterError =
  | OpenRouterApiKeyError
  | OpenRouterInsufficientCreditsError
  | OpenRouterRateLimitError
  | OpenRouterModelUnavailableError
  | AxiosError;

export interface OpenRouterChatCompletionChoice {
  index: number;
  message: {
    role: string;
    content: string;
  };
  finish_reason: string;
}

export interface OpenRouterResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

const BASE_URL = "https://openrouter.ai/api/v1";
const DEFAULT_TIMEOUT = 30000; // 30 seconds

export class OpenRouterService {
  private client: AxiosInstance;

  constructor(apiKey: string) {
    if (!apiKey || apiKey.length < 20) {
      throw new Error("Invalid OpenRouter API key format");
    }

    this.client = axios.create({
      baseURL: BASE_URL,
      timeout: DEFAULT_TIMEOUT,
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
    });
  }

  /**
   * Send a chat completion request to OpenRouter
   */
  async chatCompletion(
    model: string,
    messages: Array<{ role: string; content: string }>,
    options: {
      temperature?: number;
      max_tokens?: number;
      response_format?: { type: "json_object" };
    } = {}
  ): Promise<OpenRouterResponse> {
    const response = await this.client.post<OpenRouterResponse>(
      "/chat/completions",
      {
        model,
        messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.max_tokens ?? 4096,
        response_format: options.response_format,
      } as AxiosRequestConfig,
    );

    return response.data;
  }

  /**
   * Generate an interview blueprint based on resume, role, and experience level
   */
  async generateBlueprint(
    resumeText: string,
    desiredRole: string,
    experienceLevel: string,
    model?: string
  ): Promise<{
    success: boolean;
    blueprint?: {
      overview: string;
      questions: Array<{
        category: string;
        prompt: string;
        difficulty: number;
        objective: string;
      }>;
      competencies: string[];
    };
    error?: string;
  }> {
    try {
      const chosenModel = model || process.env.OPENROUTER_MODEL || "openrouter/free";

      const systemPrompt = "Create a factual interview blueprint as JSON. Do not invent resume facts. Include overview, questions, and competencies. Questions must be an array of {category, prompt, difficulty, objective}. The response must be valid JSON objects only.";

      const userPrompt = JSON.stringify({
        role: desiredRole,
        experienceLevel,
        resume: resumeText,
      });

      const response = await this.chatCompletion(chosenModel, [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ], {
        temperature: 0.3,
        max_tokens: 2048,
        response_format: { type: "json_object" },
      });

      if (!response.choices || response.choices.length === 0) {
        return { success: false, error: "AI provider returned no choices" };
      }

      const content = response.choices[0].message.content;
      if (!content) {
        return { success: false, error: "AI provider returned empty content" };
      }

      let blueprint: any;
      try {
        blueprint = JSON.parse(content);
      } catch {
        return { success: false, error: "AI provider returned invalid JSON" };
      }

      // Validate blueprint structure
      if (!blueprint.questions || !Array.isArray(blueprint.questions)) {
        return { success: false, error: "AI blueprint has no questions array" };
      }

      if (blueprint.questions.length === 0) {
        return { success: false, error: "AI blueprint has no questions" };
      }

      return {
        success: true,
        blueprint: {
          overview: blueprint.overview || "",
          questions: blueprint.questions.map((q: any) => ({
            category: q.category || "Technical",
            prompt: q.prompt || "",
            difficulty: typeof q.difficulty === "number" ? q.difficulty : 1,
            objective: q.objective || "",
          })),
          competencies: blueprint.competencies || [],
        },
      };
    } catch (error) {
      const err = error as { message: string };
      return { success: false, error: err.message || "Unknown AI generation error" };
    }
  }

  /**
   * Generate an interview assessment based on candidate answers
   */
  async generateAssessment(
    interviewId: number,
    resumeText: string,
    desiredRole: string,
    experienceLevel: string,
    answers: Array<{
      questionId: number;
      questionPrompt: string;
      answerText: string;
      category: string;
    }>,
    model?: string
  ): Promise<{
    success: boolean;
    assessment?: {
      overallScore: number;
      technicalScore?: number;
      communicationScore?: number;
      strengths: string[];
      improvementAreas: string[];
      summary: string;
    };
    error?: string;
  }> {
    try {
      const chosenModel = model || process.env.OPENROUTER_MODEL || "openrouter/free";

      const systemPrompt = "You are an expert interview evaluator. Evaluate the candidate's answers based on the resume, role, and experience level. Provide a structured assessment with an overall score (0-100), technical score (0-100 if applicable), communication score (0-100), strengths, improvement areas, and a summary. The response must be valid JSON objects only.";

      // Build the messages for the assessment
      const answerSummaries = answers.map(
        (a) => `- Question [${a.category}]: "${a.questionPrompt}"\nAnswer: "${a.answerText}"`
      ).join("\n");

      const userPrompt = JSON.stringify({
        overallScore: 0,
        technicalScore: 0,
        communicationScore: 0,
        strengths: [],
        improvementAreas: [],
        summary: "",
        resume: resumeText,
        desiredRole,
        experienceLevel,
        answers: answerSummaries,
      });

      const response = await this.chatCompletion(chosenModel, [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ], {
        temperature: 0.2,
        max_tokens: 2048,
        response_format: { type: "json_object" },
      });

      if (!response.choices || response.choices.length === 0) {
        return { success: false, error: "AI provider returned no choices" };
      }

      const content = response.choices[0].message.content;
      if (!content) {
        return { success: false, error: "AI provider returned empty content" };
      }

      let assessment: any;
      try {
        assessment = JSON.parse(content);
      } catch {
        return { success: false, error: "AI provider returned invalid JSON" };
      }

      // Validate assessment structure
      if (typeof assessment.overallScore !== "number") {
        return { success: false, error: "AI assessment missing overallScore" };
      }

      return {
        success: true,
        assessment: {
          overallScore: assessment.overallScore,
          technicalScore: assessment.technicalScore,
          communicationScore: assessment.communicationScore,
          strengths: Array.isArray(assessment.strengths) ? assessment.strengths : [],
          improvementAreas: Array.isArray(assessment.improvement_areas || assessment.improvementAreas)
            ? assessment.improvement_areas || assessment.improvementAreas
            : [],
          summary: assessment.summary || "",
        },
      };
    } catch (error) {
      const err = error as { message: string };
      return { success: false, error: err.message || "Unknown AI generation error" };
    }
  }

  /**
   * Handle OpenRouter API errors gracefully
   */
  private handleAxiosError(error: unknown): never {
    const err = error as AxiosError<{ message?: string; type?: string; code?: string }>;

    if (!err.response) {
      throw new Error("Network error or server unreachable. Please check your connection.");
    }

    const status = err.response.status;
    const data = err.response.data as { message?: string; type?: string; code?: string } || {};

    // Handle specific HTTP status codes
    switch (status) {
      case 401:
        if (data.type === "invalid_api_key") {
          throw new Error(
            "Invalid OpenRouter API key. Please check your OPENROUTER_API_KEY environment variable."
          );
        }
        throw new Error(
          data.message || "Invalid API key or insufficient permissions. Please check your OpenRouter credentials."
        );

      case 402:
        throw new Error(
          data.message || "Your OpenRouter account does not have sufficient credits. Please top up your account."
        );

      case 429:
        throw new Error(
          data.message || "Rate limit exceeded. Please wait a moment and try again."
        );

      case 404:
        throw new Error(
          data.message || "The requested model or endpoint was not found. Please check OPENROUTER_MODEL."
        );

      case 500:
      case 502:
      case 503:
        throw new Error(
          data.message || "OpenRouter server error. Please try again later."
        );

      default:
        throw new Error(
          data.message ||
            `Request failed with status ${status}. Please check your OpenRouter configuration.`
        );
    }
  }
}

/**
 * Create an OpenRouter service instance from environment variables
 * Returns null if the required env vars are not configured
 */
export function createOpenRouterService(): OpenRouterService | null {
  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    console.warn("⚠️ OPENROUTER_API_KEY not configured. AI features will be disabled.");
    return null;
  }

  try {
    return new OpenRouterService(apiKey);
  } catch (error) {
    console.error("❌ Failed to create OpenRouter service:", error);
    return null;
  }
}
