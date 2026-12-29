import { defineConfig } from "@playwright/test";
import settings from "./playwright.config";

export default defineConfig({
  ...settings,
  testIgnore: [],
  testMatch: "cloud-library.spec.ts",
  outputDir: "test-results/cloud",
  use: { ...settings.use, baseURL: "http://localhost:4174" },
  webServer: {
    command: "npm run dev -- --port 4174 --strictPort --bypass-lock",
    url: "http://localhost:4174",
    env: {
      VITE_LAWLOOP_CLOUD_LIBRARY: "true",
      VITE_SUPABASE_URL: "https://lawloop-test.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_browser_tests",
    },
  },
});
