import { defineConfig, devices } from "@playwright/test";
import { OWNER } from "./e2e/accounts";
import { localEnv } from "./scripts/local";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://localhost:3100",
    ...devices["Desktop Chrome"],
    viewport: { width: 1280, height: 800 },
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
  },
  projects: [{ name: "setup", testMatch: /auth\.setup\.ts/ }, { name: "site", dependencies: ["setup"] }],
  webServer: {
    // The production build: hydration in dev mode is slow enough to make state checks flaky.
    command: "npm run build && npm run start -- -p 3100",
    url: "http://localhost:3100",
    // Always the local database, whatever .env.local points at: the tests sign in and write.
    env: { ...localEnv(), LOCAL_OWNER_EMAIL: OWNER.email, LOCAL_OWNER_PASSWORD: OWNER.password },
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
