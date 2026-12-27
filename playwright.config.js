// @ts-check
const { defineConfig, devices } = require("@playwright/test");
const { env } = require("./config/env");

const otpServerBaseUrl = env.otpServerUrl.replace(/\/+$/, "");
const isLocalOtpServer = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(
    otpServerBaseUrl
);

module.exports = defineConfig({
    testDir: "./tests",
    timeout: 30 * 1000,
    expect: {
        timeout: 10 * 1000,
    },
    fullyParallel: false,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: 1,
    reporter: [
        ["list"],
        ["html", { open: "never", outputFolder: "playwright-report" }],
    ],
    ...(isLocalOtpServer
        ? {
              webServer: {
                  command: "node server.js",
                  url: `${otpServerBaseUrl}/health`,
                  reuseExistingServer: true,
                  timeout: 15 * 1000,
              },
          }
        : {}),
    use: {
        baseURL: env.baseUrl,
        headless: env.headless,
        launchOptions: {
            slowMo: env.slowMo,
        },
        httpCredentials: env.httpCredentials,
        screenshot: "only-on-failure",
        trace: "on-first-retry",
        video: "off",
        viewport: { width: 1366, height: 768 },
    },
    projects: [
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
        },
    ],
});
