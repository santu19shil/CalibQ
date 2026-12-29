import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { test } from "node:test";

const source = async (fileName) =>
  readFile(new URL(`../src/${fileName}`, import.meta.url), "utf8");

test("frontend does not contain hardcoded test credentials", async () => {
  const app = await source("App.tsx");

  assert.doesNotMatch(app, /test@calibq\.com|password123/);
});

test("the supplied logo is a public frontend asset and is referenced by the app", async () => {
  await access(new URL("../public/calibq-logo.png", import.meta.url));
  const app = await source("App.tsx");
  const login = await source("LoginScreen.tsx");

  assert.match(app, /\/calibq-logo\.png/);
  assert.match(login, /\/calibq-logo\.png/);
});

test("environment checks require an explicit device-check action", async () => {
  const screen = await source("EnvironmentCheckScreen.tsx");

  assert.match(screen, /Start Device Check/);
  assert.match(screen, /runAllChecks\(true\)/);
  assert.match(screen, /apiUrl\("\/api\/health"\)/);
});

test("landing page CTAs delegate to the real authentication screen", async () => {
  const landing = await source("LandingPage.tsx");

  assert.doesNotMatch(landing, /setShowLoginModal|test@calibq\.com|password123/);
  assert.match(landing, /onClick=\{onLogin\}/);
  assert.match(landing, /onClick=\{onRegister\}/);
});
