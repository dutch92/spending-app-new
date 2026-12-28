import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { version } from "./package.json";
const base = process.env.PAGES_BASE || "/";
if (!/^\/(?:[a-zA-Z0-9_-]+\/)?$/.test(base)) throw Error("Invalid PAGES_BASE");
export default defineConfig({
  base,
  define: { __VERSION__: JSON.stringify(version) },
  plugins: [
    VitePWA({
      registerType: "prompt",
      includeAssets: ["180.png"],
      manifest: {
        id: base,
        start_url: base,
        scope: base,
        name: "Spending App",
        short_name: "Spending",
        display: "standalone",
        theme_color: "#FEF9F2",
        background_color: "#FEF9F2",
        icons: [192, 512].map((n) => ({
          src: base + n + ".png",
          type: "image/png",
          sizes: n + "x" + n,
          purpose: "any maskable",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{html,js,css,png,ttf,webmanifest}"],
        navigateFallback: "index.html",
        navigateFallbackAllowlist: [
          new RegExp("^" + base + "(?:index[.]html)?$"),
        ],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
