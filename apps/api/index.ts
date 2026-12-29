import "dotenv/config";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import helmet from "helmet";
import cors from "cors";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { z } from "zod";
import { Pool } from "pg";
import rateLimit from "express-rate-limit";
import multer from "multer";
import {
  createOpenRouterService,
  type OpenRouterService,
} from "./src/openRouterService";

const accessTokenSecret = process.env.ACCESS_TOKEN_SECRET;
const refreshTokenSecret = process.env.REFRESH_TOKEN_SECRET;

if (!accessTokenSecret || !refreshTokenSecret) {
  throw new Error("ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET are required.");
}

const accessTokenSigningSecret: string = accessTokenSecret;
const refreshTokenSigningSecret: string = refreshTokenSecret;

const port = Number(process.env.API_PORT || 3001);
const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
    credentials: true,
  }),
);
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true }));

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool.on("connect", () => {
  console.log("📊 PostgreSQL database connected");
});

pool.on("error", (error) => {
  console.error("📊 PostgreSQL database error:", error.message);
});

const query = (text: string, params?: unknown[]) => pool.query(text, params);

const executeTransaction = async <T>(
  callback: (client: import("pg").PoolClient) => Promise<T>,
): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many authentication attempts. Please try again later.",
  },
});

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many password reset attempts. Please try again later.",
  },
});

const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many AI requests. Please try again later." },
});

const openRouterService = createOpenRouterService();

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});

app.use("/api", generalLimiter);
app.use("/api/auth/register", authLimiter);
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/refresh", authLimiter);
app.use("/api/auth/password-reset-request", authLimiter);
app.use("/api/auth/password-reset-validate", passwordResetLimiter);

const registerSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

const passwordResetRequestSchema = z.object({
  email: z.string().email(),
});

const passwordResetValidateSchema = z.object({
  token: z.string().min(32),
  newPassword: z.string().min(8).max(128),
});

type AuthUser = {
  id: number;
  role: string;
  organizationId?: number;
};

function signAccessToken(user: AuthUser): string {
  return jwt.sign(
    { userId: user.id, role: user.role, organizationId: user.organizationId },
    accessTokenSigningSecret,
    { expiresIn: "15m" },
  );
}

function signRefreshToken(user: AuthUser): string {
  return jwt.sign(
    { userId: user.id, role: user.role, organizationId: user.organizationId },
    refreshTokenSigningSecret,
    { expiresIn: "30d" },
  );
}

function getCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie;
  if (!header) return undefined;

  const entry = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return entry ? decodeURIComponent(entry.slice(name.length + 1)) : undefined;
}

function setRefreshCookie(response: Response, token: string): void {
  const attributes = [
    `calibq-refresh-token=${encodeURIComponent(token)}`,
    "HttpOnly",
    "SameSite=Strict",
    "Path=/api/auth",
    `Max-Age=${30 * 24 * 60 * 60}`,
  ];
  if (process.env.NODE_ENV === "production") attributes.push("Secure");
  response.setHeader("Set-Cookie", attributes.join("; "));
}

function clearRefreshCookie(response: Response): void {
  response.setHeader(
    "Set-Cookie",
    "calibq-refresh-token=; HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age=0",
  );
}

function authenticateToken(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    response.status(401).json({ message: "Access denied. No token provided." });
    return;
  }

  try {
    const decoded = jwt.verify(
      authorization.slice("Bearer ".length),
      accessTokenSigningSecret,
    ) as unknown as {
      userId: number;
      role: string;
      organizationId?: number;
    };
    request.user = {
      id: decoded.userId,
      role: decoded.role,
      organizationId: decoded.organizationId,
    };
    next();
  } catch {
    response.status(403).json({ message: "Invalid or expired token." });
  }
}

function authorize(allowedRoles: string[]) {
  return (request: Request, response: Response, next: NextFunction): void => {
    if (!request.user || !allowedRoles.includes(request.user.role)) {
      response
        .status(403)
        .json({ message: "Access denied. Insufficient permissions." });
      return;
    }
    next();
  };
}

function requireUserId(request: Request, response: Response): number | null {
  const userId = request.user?.id;
  if (!userId) {
    response.status(401).json({ message: "Authentication required." });
    return null;
  }
  return userId;
}

function isPdf(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).toString() === "%PDF-";
}

function isZip(buffer: Buffer): boolean {
  return buffer.subarray(0, 2).toString("hex") === "504b";
}

async function extractResumeText(file: Express.Multer.File): Promise<string> {
  if (file.mimetype === "application/pdf" && isPdf(file.buffer)) {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: file.buffer });
    try {
      const result = await parser.getText();
      return result.text.trim();
    } finally {
      await parser.destroy();
    }
  }
  if (
    file.mimetype ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" &&
    isZip(file.buffer)
  ) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return result.value.trim();
  }
  throw new Error("Unsupported or invalid resume file.");
}

const resumeRoute = [authenticateToken, resumeUpload.single("file")];

app.post("/api/resumes", ...resumeRoute, async (request, response) => {
  const userId = requireUserId(request, response);
  if (!userId) return;
  const file = request.file;
  if (!file) {
    response
      .status(400)
      .json({ message: "A PDF or DOCX resume file is required." });
    return;
  }
  try {
    const textContent = await extractResumeText(file);
    if (!textContent) {
      response
        .status(422)
        .json({ message: "The resume did not contain extractable text." });
      return;
    }
    const email =
      textContent.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0] ?? null;
    const result = await query(
      'INSERT INTO "resume" (user_id, file_name, mime_type, file_size, text_content, parsed_data, status, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) RETURNING id, file_name, mime_type, file_size, parsed_data, status, created_at',
      [
        userId,
        file.originalname,
        file.mimetype,
        file.size,
        textContent,
        JSON.stringify({ email }),
        "PARSED",
      ],
    );
    response.status(201).json({ resume: result.rows[0] });
  } catch (error) {
    console.error(
      "Resume processing error:",
      error instanceof Error ? error.message : "unknown error",
    );
    response.status(422).json({ message: "Resume could not be parsed." });
  }
});

app.post(
  "/api/blueprint/generate",
  aiLimiter,
  authenticateToken,
  async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) return;
    const parsed = z
      .object({
        resumeId: z.number().int().positive(),
        desiredRole: z.string().min(2).max(120),
        experienceLevel: z.enum(["entry", "mid", "senior", "lead"]),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      response
        .status(400)
        .json({
          message: "Invalid blueprint request.",
          errors: parsed.error.format(),
        });
      return;
    }
    try {
      const resume = await query(
        'SELECT text_content FROM "resume" WHERE id = $1 AND user_id = $2',
        [parsed.data.resumeId, userId],
      );
      if (!resume.rows[0]) {
        response.status(404).json({ message: "Resume not found." });
        return;
      }

      // Use OpenRouter service for blueprint generation
      if (!openRouterService) {
        response
          .status(503)
          .json({
            message:
              "AI provider is not configured. Please set OPENROUTER_API_KEY.",
          });
        return;
      }

      const result = await openRouterService.generateBlueprint(
        resume.rows[0].text_content,
        parsed.data.desiredRole,
        parsed.data.experienceLevel,
      );

      if (!result.success) {
        response
          .status(502)
          .json({ message: result.error || "Blueprint generation failed." });
        return;
      }

      response.json({ blueprint: result.blueprint });
    } catch (error) {
      console.error(
        "Blueprint generation error:",
        error instanceof Error ? error.message : "unknown error",
      );
      response.status(502).json({ message: "Blueprint generation failed." });
    }
  },
);

const interviewRequestSchema = z.object({
  resumeId: z.number().int().positive(),
  desiredRole: z.string().min(2).max(120),
  experienceLevel: z.enum(["entry", "mid", "senior", "lead"]),
  blueprint: z
    .object({
      questions: z
        .array(
          z.object({
            category: z.string().min(1),
            prompt: z.string().min(1),
            difficulty: z.number().int().min(1).max(5).default(1),
            objective: z.string().optional(),
          }),
        )
        .min(1),
    })
    .passthrough(),
});

async function ownedInterview(userId: number, interviewId: number) {
  const result = await query(
    "SELECT id, user_id, resume_id, desired_role, experience_level, blueprint, status, started_at, completed_at, created_at FROM interview WHERE id = $1 AND user_id = $2",
    [interviewId, userId],
  );
  return result.rows[0] as Record<string, unknown> | undefined;
}

app.post("/api/interviews", authenticateToken, async (request, response) => {
  const userId = requireUserId(request, response);
  if (!userId) return;
  const parsed = interviewRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    response
      .status(400)
      .json({
        message: "Invalid interview request.",
        errors: parsed.error.format(),
      });
    return;
  }
  try {
    const resume = await query(
      'SELECT id FROM "resume" WHERE id = $1 AND user_id = $2',
      [parsed.data.resumeId, userId],
    );
    if (!resume.rows[0]) {
      response.status(404).json({ message: "Resume not found." });
      return;
    }
    const interview = await executeTransaction(async (client) => {
      const created = await client.query(
        "INSERT INTO interview (user_id, resume_id, desired_role, experience_level, blueprint, status, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,'READY',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) RETURNING id, status, created_at",
        [
          userId,
          parsed.data.resumeId,
          parsed.data.desiredRole,
          parsed.data.experienceLevel,
          JSON.stringify(parsed.data.blueprint),
        ],
      );
      for (const [
        position,
        question,
      ] of parsed.data.blueprint.questions.entries()) {
        await client.query(
          "INSERT INTO interview_question (interview_id, position, category, prompt, difficulty, objective, created_at) VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP)",
          [
            created.rows[0].id,
            position,
            question.category,
            question.prompt,
            question.difficulty,
            question.objective ?? null,
          ],
        );
      }
      return created.rows[0];
    });
    response.status(201).json({ interview });
  } catch (error) {
    console.error(
      "Interview creation error:",
      error instanceof Error ? error.message : "unknown error",
    );
    response.status(500).json({ message: "Interview could not be created." });
  }
});

app.get("/api/interviews", authenticateToken, async (request, response) => {
  const userId = requireUserId(request, response);
  if (!userId) return;
  const result = await query(
    "SELECT id, resume_id, desired_role, experience_level, status, started_at, completed_at, created_at FROM interview WHERE user_id = $1 ORDER BY created_at DESC",
    [userId],
  );
  response.json({ interviews: result.rows });
});

app.get(
  "/api/interviews/:interviewId",
  authenticateToken,
  async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) return;
    const interviewId = Number(request.params.interviewId);
    if (!Number.isInteger(interviewId)) {
      response.status(400).json({ message: "Invalid interview id." });
      return;
    }
    const interview = await ownedInterview(userId, interviewId);
    if (!interview) {
      response.status(404).json({ message: "Interview not found." });
      return;
    }
    const questions = await query(
      "SELECT q.id, q.position, q.category, q.prompt, q.difficulty, q.objective, a.id AS answer_id, a.answer_text, a.transcript, a.score, a.feedback FROM interview_question q LEFT JOIN candidate_answer a ON a.question_id = q.id WHERE q.interview_id = $1 ORDER BY q.position",
      [interviewId],
    );
    response.json({ interview, questions: questions.rows });
  },
);

app.post(
  "/api/interviews/:interviewId/start",
  authenticateToken,
  async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) return;
    const interviewId = Number(request.params.interviewId);
    const interview = await ownedInterview(userId, interviewId);
    if (!interview) {
      response.status(404).json({ message: "Interview not found." });
      return;
    }
    if (interview.status === "COMPLETED") {
      response.status(409).json({ message: "Interview is already completed." });
      return;
    }
    await query(
      "UPDATE interview SET status = 'IN_PROGRESS', started_at = COALESCE(started_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2",
      [interviewId, userId],
    );
    response.json({ status: "IN_PROGRESS" });
  },
);

app.get(
  "/api/interviews/:interviewId/current-question",
  authenticateToken,
  async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) return;
    const interviewId = Number(request.params.interviewId);
    if (!(await ownedInterview(userId, interviewId))) {
      response.status(404).json({ message: "Interview not found." });
      return;
    }
    const result = await query(
      "SELECT q.id, q.position, q.category, q.prompt, q.difficulty, q.objective FROM interview_question q LEFT JOIN candidate_answer a ON a.question_id = q.id WHERE q.interview_id = $1 AND a.id IS NULL ORDER BY q.position LIMIT 1",
      [interviewId],
    );
    if (!result.rows[0]) {
      response.status(404).json({ message: "No unanswered question remains." });
      return;
    }
    response.json({ question: result.rows[0] });
  },
);

app.post(
  "/api/interviews/:interviewId/questions/:questionId/answer",
  authenticateToken,
  async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) return;
    const parsed = z
      .object({
        answerText: z.string().min(1).max(20000),
        transcript: z.string().max(20000).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) {
      response.status(400).json({ message: "A non-empty answer is required." });
      return;
    }
    const interviewId = Number(request.params.interviewId);
    const questionId = Number(request.params.questionId);
    const ownership = await query(
      "SELECT q.id FROM interview_question q JOIN interview i ON i.id = q.interview_id WHERE q.id = $1 AND q.interview_id = $2 AND i.user_id = $3",
      [questionId, interviewId, userId],
    );
    if (!ownership.rows[0]) {
      response.status(404).json({ message: "Question not found." });
      return;
    }
    try {
      const answer = await query(
        "INSERT INTO candidate_answer (question_id, answer_text, transcript, created_at, updated_at) VALUES ($1,$2,$3,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) RETURNING id, question_id, answer_text, transcript, created_at",
        [questionId, parsed.data.answerText, parsed.data.transcript ?? null],
      );
      response.status(201).json({ answer: answer.rows[0] });
    } catch (error) {
      if ((error as { code?: string }).code === "23505") {
        response
          .status(409)
          .json({ message: "This question has already been answered." });
        return;
      }
      response.status(500).json({ message: "Answer could not be saved." });
    }
  },
);

app.post(
  "/api/interviews/:interviewId/complete",
  authenticateToken,
  async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) return;
    const interviewId = Number(request.params.interviewId);
    if (!(await ownedInterview(userId, interviewId))) {
      response.status(404).json({ message: "Interview not found." });
      return;
    }
    const unanswered = await query(
      "SELECT q.id FROM interview_question q LEFT JOIN candidate_answer a ON a.question_id = q.id WHERE q.interview_id = $1 AND a.id IS NULL",
      [interviewId],
    );
    if (unanswered.rows.length > 0) {
      response
        .status(409)
        .json({
          message: "All questions must be answered before completion.",
          remaining: unanswered.rows.length,
        });
      return;
    }

    // Get interview details for assessment
    const interview = await ownedInterview(userId, interviewId);
    if (!interview) {
      response.status(404).json({ message: "Interview not found." });
      return;
    }

    // Get the resume text and answers for assessment
    const resumeResult = await query(
      'SELECT text_content FROM "resume" WHERE id = $1 AND user_id = $2',
      [interview.resume_id, userId],
    );
    const resumeText = resumeResult.rows[0]?.text_content || "";

    // Get all answers with question categories
    const answersResult = await query(
      `
    SELECT q.id as "questionId", q.prompt as "questionPrompt", q.category, ca.answer_text as "answerText", ca.transcript
    FROM candidate_answer ca
    JOIN interview_question q ON ca.question_id = q.id
    WHERE q.interview_id = $1
    ORDER BY q.position
  `,
      [interviewId],
    );

    const answers = answersResult.rows.map((row: any) => ({
      questionId: row.questionId,
      questionPrompt: row.questionPrompt || row.category || "Technical",
      answerText: row.answerText || "",
      category: row.category || "Technical",
    }));

    // Generate assessment using OpenRouter
    if (!openRouterService) {
      response
        .status(503)
        .json({
          status: "COMPLETED",
          assessment: null,
          message:
            "AI evaluation provider not configured. Set OPENROUTER_API_KEY.",
        });
      return;
    }

    const assessmentResult = await openRouterService.generateAssessment(
      interviewId,
      resumeText,
      String(interview.desired_role || "Software Engineer"),
      String(interview.experience_level || "mid"),
      answers,
    );

    if (!assessmentResult.success) {
      // Still mark as completed, but with no assessment
      assessmentResult.error = "AI assessment generation failed";
    }

    // Create or update the interview assessment
    const overallScore = assessmentResult.assessment?.overallScore ?? 0;
    const technicalScore = assessmentResult.assessment?.technicalScore;
    const communicationScore = assessmentResult.assessment?.communicationScore;
    const strengths = assessmentResult.assessment?.strengths ?? [];
    const improvementAreas =
      assessmentResult.assessment?.improvementAreas ?? [];
    const summary = assessmentResult.assessment?.summary ?? "";

    // Upsert the interview assessment
    await query(
      `
    INSERT INTO "interview_assessment" (interview_id, overall_score, technical_score, communication_score, report, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    ON CONFLICT (interview_id)
    DO UPDATE SET overall_score = $2, technical_score = $3, communication_score = $4, report = $5, updated_at = CURRENT_TIMESTAMP
  `,
      [
        interviewId,
        overallScore,
        technicalScore,
        communicationScore,
        JSON.stringify({ strengths, improvementAreas, summary }),
      ],
    );

    response.json({
      status: "COMPLETED",
      assessment: {
        overallScore,
        technicalScore,
        communicationScore,
        strengths,
        improvementAreas,
        summary,
      },
    });
  },
);

app.get(
  "/api/interviews/:interviewId/report",
  authenticateToken,
  async (request, response) => {
    const userId = requireUserId(request, response);
    if (!userId) return;
    const interviewId = Number(request.params.interviewId);
    if (!(await ownedInterview(userId, interviewId))) {
      response.status(404).json({ message: "Interview not found." });
      return;
    }
    const result = await query(
      "SELECT overall_score, technical_score, communication_score, report FROM interview_assessment WHERE interview_id = $1",
      [interviewId],
    );
    if (!result.rows[0]) {
      response
        .status(404)
        .json({ message: "Assessment report is not available." });
      return;
    }
    response.json({ report: result.rows[0] });
  },
);

app.post("/api/auth/register", async (request, response) => {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) {
    response
      .status(400)
      .json({ message: "Validation failed", errors: parsed.error.format() });
    return;
  }

  try {
    const { name, email, password } = parsed.data;
    const existing = await query('SELECT id FROM "User" WHERE email = $1', [
      email,
    ]);
    if (existing.rows.length > 0) {
      response.status(409).json({ message: "Email already registered." });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const created = await query(
      'INSERT INTO "User" (name, email, password, role, created_at, updated_at) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) RETURNING id, name, email, role',
      [name ?? null, email, hashedPassword, "CANDIDATE"],
    );
    const user = created.rows[0] as {
      id: number;
      name: string | null;
      email: string;
      role: string;
    };
    const authUser = { id: user.id, role: user.role };
    const refreshToken = signRefreshToken(authUser);
    const tokenHash = await bcrypt.hash(refreshToken, 12);

    await query(
      "INSERT INTO refresh_token (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')",
      [user.id, tokenHash],
    );

    setRefreshCookie(response, refreshToken);
    response.status(201).json({
      message: "User registered successfully.",
      user,
      accessToken: signAccessToken(authUser),
    });
  } catch (error) {
    console.error(
      "Registration error:",
      error instanceof Error ? error.message : error,
    );
    response.status(500).json({ message: "Internal server error." });
  }
});

app.post("/api/auth/login", async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    response
      .status(400)
      .json({ message: "Validation failed", errors: parsed.error.format() });
    return;
  }

  try {
    const result = await query(
      'SELECT id, name, email, password, role FROM "User" WHERE email = $1',
      [parsed.data.email],
    );
    const user = result.rows[0] as
      | {
          id: number;
          name: string | null;
          email: string;
          password: string;
          role: string;
        }
      | undefined;
    if (!user || !(await bcrypt.compare(parsed.data.password, user.password))) {
      response.status(401).json({ message: "Invalid credentials." });
      return;
    }

    const authUser = { id: user.id, role: user.role };
    const refreshToken = signRefreshToken(authUser);
    const tokenHash = await bcrypt.hash(refreshToken, 12);
    await query(
      "INSERT INTO refresh_token (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')",
      [user.id, tokenHash],
    );

    setRefreshCookie(response, refreshToken);
    response.json({
      message: "Logged in successfully.",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      accessToken: signAccessToken(authUser),
    });
  } catch (error) {
    console.error(
      "Login error:",
      error instanceof Error ? error.message : error,
    );
    response.status(500).json({ message: "Internal server error." });
  }
});

app.post("/api/auth/refresh", async (request, response) => {
  const refreshToken = getCookie(request, "calibq-refresh-token");
  if (!refreshToken) {
    response
      .status(401)
      .json({ message: "No refresh token found in cookies." });
    return;
  }

  try {
    const decoded = jwt.verify(
      refreshToken,
      refreshTokenSigningSecret,
    ) as unknown as {
      userId: number;
      role: string;
      organizationId?: number;
    };
    const tokens = await query(
      "SELECT id, token_hash FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()",
      [decoded.userId],
    );
    const stored = (
      tokens.rows as Array<{ id: number; token_hash: string }>
    ).find((row) => bcrypt.compareSync(refreshToken, row.token_hash));
    if (!stored) {
      response
        .status(403)
        .json({ message: "Refresh token has been revoked or expired." });
      return;
    }

    await query("UPDATE refresh_token SET revoked_at = NOW() WHERE id = $1", [
      stored.id,
    ]);
    const authUser = {
      id: decoded.userId,
      role: decoded.role,
      organizationId: decoded.organizationId,
    };
    const replacement = signRefreshToken(authUser);
    await query(
      "INSERT INTO refresh_token (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')",
      [authUser.id, await bcrypt.hash(replacement, 12)],
    );
    setRefreshCookie(response, replacement);
    response.json({
      message: "Token refreshed successfully.",
      accessToken: signAccessToken(authUser),
    });
  } catch {
    response.status(401).json({ message: "Refresh token expired or invalid." });
  }
});

app.post("/api/auth/logout", async (request, response) => {
  const refreshToken = getCookie(request, "calibq-refresh-token");
  clearRefreshCookie(response);
  if (!refreshToken) {
    response.json({ message: "Logged out successfully." });
    return;
  }

  try {
    const decoded = jwt.verify(
      refreshToken,
      refreshTokenSigningSecret,
    ) as unknown as {
      userId: number;
      role: string;
      organizationId?: number;
    };
    const tokens = await query(
      "SELECT id, token_hash FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL",
      [decoded.userId],
    );
    const stored = (
      tokens.rows as Array<{ id: number; token_hash: string }>
    ).find((row) => bcrypt.compareSync(refreshToken, row.token_hash));
    if (stored)
      await query("UPDATE refresh_token SET revoked_at = NOW() WHERE id = $1", [
        stored.id,
      ]);
  } catch {
    // Logout remains idempotent when the cookie is expired or invalid.
  }
  response.json({ message: "Logged out successfully." });
});

app.post("/api/auth/password-reset-request", async (request, response) => {
  const parsed = passwordResetRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    response
      .status(400)
      .json({ message: "Validation failed", errors: parsed.error.format() });
    return;
  }

  const emailProvider = process.env.PASSWORD_RESET_EMAIL_PROVIDER;
  if (!emailProvider) {
    response
      .status(503)
      .json({ message: "Password reset email service is not configured." });
    return;
  }

  try {
    const result = await query('SELECT id FROM "User" WHERE email = $1', [
      parsed.data.email,
    ]);
    if (result.rows.length > 0) {
      const token = randomBytes(32).toString("hex");
      const tokenHash = await bcrypt.hash(token, 12);

      await executeTransaction(async (client) => {
        await client.query(
          "DELETE FROM password_reset_token WHERE user_id = $1",
          [result.rows[0].id],
        );
        await client.query(
          "INSERT INTO password_reset_token (user_id, token_hash, expires_at, created_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour', CURRENT_TIMESTAMP)",
          [result.rows[0].id, tokenHash],
        );
      });

      throw new Error(
        `Password reset email provider '${emailProvider}' has no configured sender integration.`,
      );
    }
    response.json({
      message:
        "If an account with that email exists, a reset link has been sent.",
    });
  } catch (error) {
    console.error(
      "Password reset request error:",
      error instanceof Error ? error.message : "unknown error",
    );
    response
      .status(503)
      .json({ message: "Password reset email service is unavailable." });
  }
});

app.post("/api/auth/password-reset-validate", async (request, response) => {
  const parsed = passwordResetValidateSchema.safeParse(request.body);
  if (!parsed.success) {
    response
      .status(400)
      .json({ message: "Validation failed", errors: parsed.error.format() });
    return;
  }

  try {
    await executeTransaction(async (client) => {
      const result = await client.query(
        "SELECT id, user_id, token_hash FROM password_reset_token WHERE expires_at > NOW() FOR UPDATE",
      );
      const match = (
        result.rows as Array<{
          id: number;
          user_id: number;
          token_hash: string;
        }>
      ).find((row) => bcrypt.compareSync(parsed.data.token, row.token_hash));
      if (!match) {
        throw new Error("INVALID_OR_EXPIRED_RESET_TOKEN");
      }

      const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
      await client.query(
        'UPDATE "User" SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [passwordHash, match.user_id],
      );
      await client.query("DELETE FROM password_reset_token WHERE id = $1", [
        match.id,
      ]);
      await client.query(
        "UPDATE refresh_token SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL",
        [match.user_id],
      );
    });
    response.json({ message: "Password has been reset successfully." });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "INVALID_OR_EXPIRED_RESET_TOKEN"
    ) {
      response.status(400).json({ message: "Invalid or expired reset token." });
      return;
    }
    console.error(
      "Password reset validation error:",
      error instanceof Error ? error.message : error,
    );
    response.status(500).json({ message: "Internal server error." });
  }
});

app.get("/api/auth/me", authenticateToken, (request, response) => {
  response.json({ user: request.user });
});

app.get(
  "/api/org/dashboard",
  authenticateToken,
  authorize(["SUPER_ADMIN", "ORGANIZATION_ADMIN"]),
  (request, response) =>
    response.json({
      message: "Organization dashboard",
      organizationId: request.user?.organizationId,
    }),
);

app.get(
  "/api/recruiter/candidates",
  authenticateToken,
  authorize(["SUPER_ADMIN", "ORGANIZATION_ADMIN", "RECRUITER"]),
  (_request, response) =>
    response.json({ message: "Recruiter candidates list" }),
);

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok", message: "CalibQ API is running." });
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`🚀 CalibQ API running on http://localhost:${port}`);
  });
}

export { app, pool, query, executeTransaction, authenticateToken, authorize };
