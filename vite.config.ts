import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { readdirSync } from "node:fs";

// Auf GitHub Pages läuft die App unter /Mythomania/, lokal unter /.
const base = process.env.BASE_PATH ?? "/";

const version = `${process.env.npm_package_version ?? "0.0.0"}${
  process.env.GITHUB_SHA ? `+${process.env.GITHUB_SHA.slice(0, 7)}` : "-dev"
}`;

// Bilder liegen nicht im Precache (sonst blockieren sie die Installation), sondern werden
// beim ersten Abruf zwischengespeichert und im Leerlauf nachgeladen (siehe src/pwa.ts).
const images = ["cards", "arenas"].flatMap((dir) =>
  readdirSync(`public/${dir}`).filter((f) => f.endsWith(".webp")).map((f) => `${dir}/${f}`),
);

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(version), __IMAGES__: JSON.stringify(images) },
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["favicon.png", "apple-touch-icon.png"],
      manifest: {
        name: "MythoMania",
        short_name: "MythoMania",
        description: "Quartett-Duell mit Figuren der griechischen Mythologie",
        lang: "de",
        theme_color: "#140a20",
        background_color: "#140a20",
        display: "standalone",
        orientation: "landscape",
        start_url: base,
        scope: base,
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,json}", "icons/**/*.webp"],
        globIgnores: ["cards/**", "arenas/**"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/(cards|arenas)\/[^/]+\.webp$/.test(url.pathname),
            handler: "CacheFirst",
            options: { cacheName: "mythomania-bilder", expiration: { maxEntries: 120 } },
          },
        ],
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
});
