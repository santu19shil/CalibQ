// Rate Limiting Middleware for CalibQ API
// Simple in-memory rate limiter (for production, use Redis-based limiter like rate-limit-redis)

import type { NextFunction, Request, Response } from "express";

const rateLimiters = new Map<string, number[]>();

// Create a rate limiter for a specific endpoint/route
function createRateLimiter(
  limit: number,
  windowMs: number,
  keyGenerator?: (req: Request) => string,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = keyGenerator ? keyGenerator(req) : req.ip || "unknown";
    const now = Date.now();
    const entries = rateLimiters.get(key) || [];
    const validEntries = entries.filter((entry) => now - entry < windowMs);

    // Rate limit: max `limit` requests per `windowMs` milliseconds
    if (validEntries.length >= limit) {
      return res.status(429).json({
        message: "Too many requests. Please try again later.",
        retryAfter: Math.ceil((windowMs - (now - validEntries[0])) / 1000) + "s",
      });
    }

    validEntries.push(now);
    rateLimiters.set(key, validEntries);
    next();
  };
}

// Rate limiters for different routes
const authRateLimiter = createRateLimiter(5, 15 * 60 * 1000); // 5 auth attempts per 15 minutes
const generalRateLimiter = createRateLimiter(100, 60 * 1000); // 100 general requests per minute

export { authRateLimiter, generalRateLimiter };
