import { defineConfig } from "@playwright/test";

// The end-to-end test drives the real stack (`make up`). It signs in as the user named by
// E2E_EMAIL / E2E_PASSWORD, which must already exist (see `make e2e`).
export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
