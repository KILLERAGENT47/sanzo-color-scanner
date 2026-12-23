import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:4173/sanzo-color-scanner/",
    trace: "on-first-retry",
    launchOptions: {
      executablePath: "/usr/bin/google-chrome",
    },
  },
  projects: [
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: {
    command:
      "rm -rf .playwright-serve && mkdir -p .playwright-serve && ln -sfn ../out .playwright-serve/sanzo-color-scanner && python3 -m http.server 4173 --bind 127.0.0.1 --directory .playwright-serve",
    url: "http://127.0.0.1:4173/sanzo-color-scanner/",
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
