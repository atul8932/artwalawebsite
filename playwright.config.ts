import { defineConfig, devices } from '@playwright/test';

/**
 * E2E runs against a production build (`next start`) on port 3100 with a dedicated test database and
 * the MOCK Razorpay API (tests/e2e/mock-razorpay-server.mjs). Set E2E_BASE_URL to test a deployed
 * staging site instead (mock-dependent payment tests should then be skipped).
 */
const PORT = 3100;
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  snapshotPathTemplate: 'tests/visual-baseline/{arg}{ext}',
  globalSetup: external ? undefined : './tests/e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 45_000,
  use: {
    baseURL: external ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  projects: [
    {
      name: 'desktop-chrome',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
      },
      testIgnore: /visual/,
    },
    {
      name: 'visual',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
      },
      testMatch: /visual\.spec/,
    },
  ],
  webServer: external
    ? undefined
    : [
        {
          command: 'node tests/e2e/mock-razorpay-server.mjs',
          port: 4010,
          reuseExistingServer: !process.env.CI,
          env: { RAZORPAY_KEY_SECRET: 'e2e_key_secret' },
        },
        {
          command: `npx next start -p ${PORT}`,
          port: PORT,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
          env: {
            APP_ENV: 'staging',
            RAZORPAY_API_BASE: 'http://localhost:4010',
            RAZORPAY_KEY_ID: 'rzp_test_E2E000000000',
            RAZORPAY_KEY_SECRET: 'e2e_key_secret',
            RAZORPAY_WEBHOOK_SECRET: 'e2e_webhook_secret',
            NEXT_PUBLIC_APP_URL: `http://localhost:${PORT}`,
            ADMIN_REQUIRE_MFA: 'false',
          },
        },
      ],
});
