// Authentication unit tests. Database integration tests require an explicit opt-in
// because the configured Supabase database is a shared external service.

import assert from "node:assert/strict";
import { test } from "node:test";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

test("bcrypt hashes and verifies passwords", async () => {
  const password = "MySecurePassword!";
  const hash = await bcrypt.hash(password, 12);

  assert.match(hash, /^\$2[abxy]\$\d{2}\$/);
  assert.equal(await bcrypt.compare(password, hash), true);
  assert.equal(await bcrypt.compare("wrongpassword", hash), false);
});

test("JWT access-token claims can be signed and verified", () => {
  const secret = "unit-test-access-secret";
  const token = jwt.sign({ userId: 42, role: "CANDIDATE" }, secret, { expiresIn: "15m" });
  const decoded = jwt.verify(token, secret);

  assert.equal(decoded.userId, 42);
  assert.equal(decoded.role, "CANDIDATE");
});

test("database authentication integration is explicit and non-destructive", { skip: process.env.CALIBQ_RUN_DB_TESTS !== "true" }, () => {
  assert.fail("Database integration tests are not implemented for the current Prisma schema.");
});
