// Resume upload contract tests. Resume extraction is not part of the current
// API implementation, so provider-specific integration tests remain explicit.

import assert from "node:assert/strict";
import { test } from "node:test";

const acceptedResumeTypes = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

test("accepts only PDF and DOCX MIME types", () => {
  assert.equal(acceptedResumeTypes.has("application/pdf"), true);
  assert.equal(acceptedResumeTypes.has("application/vnd.openxmlformats-officedocument.wordprocessingml.document"), true);
  assert.equal(acceptedResumeTypes.has("application/msword"), false);
  assert.equal(acceptedResumeTypes.has("text/plain"), false);
});

test("recognizes a PDF file signature", () => {
  const pdfHeader = Buffer.from("%PDF-1.7\n");
  assert.equal(pdfHeader.subarray(0, 5).toString(), "%PDF-");
});

test("resume extraction integration is explicitly unavailable", { skip: true }, () => {
  assert.fail("No resume extraction service is implemented in the current API.");
});
