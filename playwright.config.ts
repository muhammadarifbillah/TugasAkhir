import { defineConfig, devices } from "@playwright/test";

const origin = "http://localhost:3100";
const viewport = { width: 1280, height: 720 };

export default defineConfig({
  testDir: "tests/browser",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // A test that only passes the second time has found something.
  retries: 0,
  workers: 2,
  // Next compiles a page on its first visit, and WebKit takes minutes to go through a long step with the Tab key.
  timeout: 300_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: origin,
    locale: "en-US",
    viewport,
    actionTimeout: 20_000,
    navigationTimeout: 120_000,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], viewport } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport } },
  ],
  webServer: {
    command: "node scripts/browser-test-server.mjs",
    url: `${origin}/api/health`,
    timeout: 300_000,
    // Whatever else answers there could be using another database.
    reuseExistingServer: false,
  },
});
