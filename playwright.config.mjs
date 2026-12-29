import { defineConfig } from "@playwright/test";

const basePath = "/metructure/";
const baseURL = "http://127.0.0.1:4173" + basePath;
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  workers: 1,
  use: {
    baseURL,
    viewport: { width: 1280, height: 720 },
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
  },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base ${basePath}`,
    url: baseURL,
  },
});
