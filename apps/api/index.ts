import "dotenv/config";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import cors from "cors";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { z } from "zod";
import { Pool } from "pg";
import rateLimit from "express-rate-limit";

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
app.use(cors({
  origin: process.env.CORS_ORIGIN || "http://localhost:5173",
  credentials: true,
}));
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
  message: { message: "Too many authentication attempts. Please try again later." },
});

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many password reset attempts. Please try again later." },
});

const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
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

  const entry = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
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

function authenticateToken(request: Request, response: Response, next: NextFunction): void {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) {
    response.status(401).json({ message: "Access denied. No token provided." });
    return;
  }

  try {
    const decoded = jwt.verify(authorization.slice("Bearer ".length), accessTokenSigningSecret) as unknown as {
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
      response.status(403).json({ message: "Access denied. Insufficient permissions." });
      return;
    }
    next();
  };
}

app.post("/api/auth/register", async (request, response) => {
  const parsed = registerSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ message: "Validation failed", errors: parsed.error.format() });
    return;
  }

  try {
    const { name, email, password } = parsed.data;
    const existing = await query('SELECT id FROM "User" WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      response.status(409).json({ message: "Email already registered." });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const created = await query(
      'INSERT INTO "User" (name, email, password, role, created_at, updated_at) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) RETURNING id, name, email, role',
      [name ?? null, email, hashedPassword, "CANDIDATE"],
    );
    const user = created.rows[0] as { id: number; name: string | null; email: string; role: string };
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
    console.error("Registration error:", error instanceof Error ? error.message : error);
    response.status(500).json({ message: "Internal server error." });
  }
});

app.post("/api/auth/login", async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ message: "Validation failed", errors: parsed.error.format() });
    return;
  }

  try {
    const result = await query('SELECT id, name, email, password, role FROM "User" WHERE email = $1', [parsed.data.email]);
    const user = result.rows[0] as { id: number; name: string | null; email: string; password: string; role: string } | undefined;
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
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      accessToken: signAccessToken(authUser),
    });
  } catch (error) {
    console.error("Login error:", error instanceof Error ? error.message : error);
    response.status(500).json({ message: "Internal server error." });
  }
});

app.post("/api/auth/refresh", async (request, response) => {
  const refreshToken = getCookie(request, "calibq-refresh-token");
  if (!refreshToken) {
    response.status(401).json({ message: "No refresh token found in cookies." });
    return;
  }

  try {
    const decoded = jwt.verify(refreshToken, refreshTokenSigningSecret) as unknown as {
      userId: number;
      role: string;
      organizationId?: number;
    };
    const tokens = await query(
      "SELECT id, token_hash FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()",
      [decoded.userId],
    );
    const stored = (tokens.rows as Array<{ id: number; token_hash: string }>).find((row) => bcrypt.compareSync(refreshToken, row.token_hash));
    if (!stored) {
      response.status(403).json({ message: "Refresh token has been revoked or expired." });
      return;
    }

    await query("UPDATE refresh_token SET revoked_at = NOW() WHERE id = $1", [stored.id]);
    const authUser = { id: decoded.userId, role: decoded.role, organizationId: decoded.organizationId };
    const replacement = signRefreshToken(authUser);
    await query(
      "INSERT INTO refresh_token (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '30 days')",
      [authUser.id, await bcrypt.hash(replacement, 12)],
    );
    setRefreshCookie(response, replacement);
    response.json({ message: "Token refreshed successfully.", accessToken: signAccessToken(authUser) });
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
    const decoded = jwt.verify(refreshToken, refreshTokenSigningSecret) as unknown as {
      userId: number;
      role: string;
      organizationId?: number;
    };
    const tokens = await query("SELECT id, token_hash FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL", [decoded.userId]);
    const stored = (tokens.rows as Array<{ id: number; token_hash: string }>).find((row) => bcrypt.compareSync(refreshToken, row.token_hash));
    if (stored) await query("UPDATE refresh_token SET revoked_at = NOW() WHERE id = $1", [stored.id]);
  } catch {
    // Logout remains idempotent when the cookie is expired or invalid.
  }
  response.json({ message: "Logged out successfully." });
});

app.post("/api/auth/password-reset-request", async (request, response) => {
  const parsed = passwordResetRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ message: "Validation failed", errors: parsed.error.format() });
    return;
  }

  const emailProvider = process.env.PASSWORD_RESET_EMAIL_PROVIDER;
  if (!emailProvider) {
    response.status(503).json({ message: "Password reset email service is not configured." });
    return;
  }

  try {
    const result = await query('SELECT id FROM "User" WHERE email = $1', [parsed.data.email]);
    if (result.rows.length > 0) {
      const token = randomBytes(32).toString("hex");
      const tokenHash = await bcrypt.hash(token, 12);

      await executeTransaction(async (client) => {
        await client.query("DELETE FROM password_reset_token WHERE user_id = $1", [result.rows[0].id]);
        await client.query(
          "INSERT INTO password_reset_token (user_id, token_hash, expires_at, created_at) VALUES ($1, $2, NOW() + INTERVAL '1 hour', CURRENT_TIMESTAMP)",
          [result.rows[0].id, tokenHash],
        );
      });

      throw new Error(`Password reset email provider '${emailProvider}' has no configured sender integration.`);
    }
    response.json({ message: "If an account with that email exists, a reset link has been sent." });
  } catch (error) {
    console.error("Password reset request error:", error instanceof Error ? error.message : "unknown error");
    response.status(503).json({ message: "Password reset email service is unavailable." });
  }
});

app.post("/api/auth/password-reset-validate", async (request, response) => {
  const parsed = passwordResetValidateSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ message: "Validation failed", errors: parsed.error.format() });
    return;
  }

  try {
    await executeTransaction(async (client) => {
      const result = await client.query(
        "SELECT id, user_id, token_hash FROM password_reset_token WHERE expires_at > NOW() FOR UPDATE",
      );
      const match = (result.rows as Array<{ id: number; user_id: number; token_hash: string }>).find((row) =>
        bcrypt.compareSync(parsed.data.token, row.token_hash),
      );
      if (!match) {
        throw new Error("INVALID_OR_EXPIRED_RESET_TOKEN");
      }

      const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
      await client.query(
        'UPDATE "User" SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        [passwordHash, match.user_id],
      );
      await client.query("DELETE FROM password_reset_token WHERE id = $1", [match.id]);
      await client.query("UPDATE refresh_token SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL", [match.user_id]);
    });
    response.json({ message: "Password has been reset successfully." });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_OR_EXPIRED_RESET_TOKEN") {
      response.status(400).json({ message: "Invalid or expired reset token." });
      return;
    }
    console.error("Password reset validation error:", error instanceof Error ? error.message : error);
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
  (request, response) => response.json({ message: "Organization dashboard", organizationId: request.user?.organizationId }),
);

app.get(
  "/api/recruiter/candidates",
  authenticateToken,
  authorize(["SUPER_ADMIN", "ORGANIZATION_ADMIN", "RECRUITER"]),
  (_request, response) => response.json({ message: "Recruiter candidates list" }),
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
