import { defineConfig } from "@playwright/test";

const PORT = 3498;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 15_000,
  expect: { timeout: 4_000 },
  forbidOnly: Boolean(process.env.CI),
  use: {
    actionTimeout: 4_000,
    baseURL: `http://127.0.0.1:${PORT}`,
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: `next start -H 127.0.0.1 -p ${PORT}`,
    // Not `port` or `url`: on WSL, probing a closed port hangs for minutes.
    wait: { stdout: /Ready in/ },
  },
});
