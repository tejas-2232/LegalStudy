import { defineConfig } from "@playwright/test";
import settings from "./playwright.config";

const accountEnv = {
  VITE_SUPABASE_URL: "https://lawloop-test.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_browser_tests",
};

export default defineConfig({
  ...settings,
  testIgnore: [],
  testMatch: [
    "cloud-library.spec.ts",
    "account-welcome.spec.ts",
    "contract-search.spec.ts",
  ],
  outputDir: "test-results/cloud",
  use: { ...settings.use, baseURL: "http://localhost:4174" },
  webServer: [
    {
      command: "npm run dev -- --port 4174 --strictPort --bypass-lock",
      url: "http://localhost:4174",
      env: { ...accountEnv, VITE_LAWLOOP_CLOUD_LIBRARY: "true" },
    },
    {
      command: "npm run dev -- --port 4175 --strictPort --bypass-lock",
      url: "http://localhost:4175",
      env: { ...accountEnv, VITE_LAWLOOP_CLOUD_LIBRARY: "false" },
    },
  ],
});
