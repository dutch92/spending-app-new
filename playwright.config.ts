import { defineConfig } from "@playwright/test";
const port = process.env.PAGES_BASE ? 4183 : 4173;
const baseURL = `http://127.0.0.1:${port}` + (process.env.PAGES_BASE || "/");
export default defineConfig({
  testDir: "tests",
  use: {
    baseURL,
    viewport: { width: 402, height: 874 },
    locale: "en-US",
    timezoneId: "Europe/Berlin",
    hasTouch: true,
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
