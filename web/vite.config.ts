import { defineConfig, loadEnv, searchForWorkspaceRoot } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { cpSync } from "node:fs";

import { supabaseOrigin } from "./src/features/account/settings.ts";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd());
  const origin = supabaseOrigin(env.VITE_SUPABASE_URL);
  const online = env.VITE_LAWLOOP_CLOUD_LIBRARY === "true";
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (
    (env.VITE_SUPABASE_URL || key || online) &&
    (!origin || !key?.startsWith("sb_publishable_"))
  ) {
    throw new Error(
      "Set an HTTPS Supabase project URL and an sb_publishable_ key, or leave both unset.",
    );
  }
  if (command === "build")
    console.info("Lawloop library mode: " + (online ? "online" : "browser"));
  return {
    worker: { format: "es" },
    server: {
      fs: {
        allow: [
          searchForWorkspaceRoot(process.cwd()),
          "../docs/semester-1-question-bank.md",
        ],
      },
    },
    plugins: [
      react(),
      {
        name: "account-csp",
        transformIndexHtml(html) {
          return html.replace(
            "object-src 'none'",
            `connect-src 'self'${origin ? " " + origin : ""}; object-src 'none'`,
          );
        },
      },
      {
        name: "distribution-licenses",
        writeBundle() {
          for (const pkg of [
            "react",
            "react-dom",
            "dexie",
            "dexie-react-hooks",
            "lucide-react",
            "ts-fsrs",
            "pdfjs-dist",
            "workbox-core",
            "@fontsource-variable/source-sans-3",
            "@fontsource-variable/source-serif-4",
            "@huggingface/transformers",
            "@huggingface/jinja",
            "@huggingface/tokenizers",
          ]) {
            cpSync(
              "node_modules/" + pkg + "/LICENSE",
              "dist/licenses/" + pkg + ".txt",
            );
          }
        },
      },
      {
        name: "pdf-resources",
        writeBundle() {
          for (const dir of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
            cpSync("node_modules/pdfjs-dist/" + dir, "dist/pdf/" + dir, {
              recursive: true,
            });
          }
        },
      },
      {
        name: "speech-resources",
        writeBundle() {
          cpSync("node_modules/sts-whisper-base/models", "dist/speech-v1", {
            recursive: true,
          });
          for (const extension of ["mjs", "wasm"]) {
            const file = "ort-wasm-simd-threaded." + extension;
            cpSync(
              "node_modules/onnxruntime-web/dist/" + file,
              "dist/speech-v1/" + file,
            );
          }
        },
      },
      VitePWA({
        manifest: {
          name: "LegalStudy",
          short_name: "LegalStudy",
          display: "standalone",
          background_color: "#faf9f6",
          theme_color: "#09564e",
          icons: [192, 512].map((size) => ({
            src: "/icon-" + size + ".png",
            sizes: size + "x" + size,
            type: "image/png",
          })),
        },
        workbox: {
          clientsClaim: true,
          directoryIndex: null,
          globIgnores: ["speech-v1/**"],
          skipWaiting: online,
          runtimeCaching: online
            ? []
            : [
                {
                  urlPattern: ({ url, request, sameOrigin }) =>
                    sameOrigin &&
                    request.mode === "navigate" &&
                    url.pathname === "/",
                  handler: "NetworkOnly",
                  options: {
                    precacheFallback: { fallbackURL: "index.html" },
                  },
                },
                {
                  urlPattern: ({ url, sameOrigin }) =>
                    sameOrigin && url.pathname.startsWith("/speech-v1/"),
                  handler: "CacheFirst",
                  options: {
                    cacheName: "legalstudy-speech-v1",
                    cacheableResponse: { statuses: [200] },
                  },
                },
              ],
          globPatterns: online
            ? []
            : ["**/*.{html,css,js,mjs,woff2,png,webp,webmanifest}", "pdf/**/*"],
          maximumFileSizeToCacheInBytes: 5000000,
          navigateFallback: null,
        },
      }),
    ],
    preview: {
      headers: {
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    },
  };
});
