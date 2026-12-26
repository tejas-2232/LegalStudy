import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { cpSync } from "node:fs";

export default defineConfig({
  plugins: [
    react(),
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
