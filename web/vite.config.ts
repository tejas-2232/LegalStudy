import { defineConfig, searchForWorkspaceRoot } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { cpSync } from "node:fs";

export default defineConfig({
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
        globIgnores: ["speech-v1/**"],
        runtimeCaching: [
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
        globPatterns: [
          "**/*.{html,css,js,mjs,woff2,png,webp,webmanifest}",
          "pdf/**/*",
        ],
        maximumFileSizeToCacheInBytes: 5000000,
        navigateFallback: "index.html",
      },
    }),
  ],
  preview: {
    headers: {
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  },
});
