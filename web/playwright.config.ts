// Regression tests for the docs site and the browser demo.
// - Locally and on PRs: serves ../site (built by `make docs`) on :8000.
// - After a deploy: SITE_URL=https://mlrcbsousa.github.io/fract-ol/ tests the live site,
//   and EXPECT_SHA makes it check that the live build is the deployed commit.
import { defineConfig, devices } from "@playwright/test";

const live = process.env.SITE_URL;
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: live ? 2 : 0, // a fresh Pages deploy can take a moment to propagate
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: live ?? "http://localhost:8000/",
    trace: "off",
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: live ? undefined : {
    command: "python3 -m http.server 8000 --directory ../site",
    url: "http://localhost:8000/",
    reuseExistingServer: true,
  },
});
