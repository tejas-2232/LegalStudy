import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testIgnore: [
    "cloud-library.spec.ts",
    "account-welcome.spec.ts",
    "contract-search.spec.ts",
  ],
  timeout: 60000,
  workers: 2,
  expect: { timeout: 12000 },
  use: {
    baseURL: "http://localhost:4173",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "npm run preview -- --port 4173 --strictPort --bypass-lock",
    url: "http://localhost:4173",
  },
});
