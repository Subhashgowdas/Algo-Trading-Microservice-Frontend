import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

// The test account's email and password, and where the app runs (git-ignored; see e2e/README.md).
if (existsSync('.env.e2e')) process.loadEnvFile('.env.e2e');

/**
 * End-to-end tests against the running stack (web app, auth-service, order-service), on the
 * paper account of a dedicated test user. One worker: the tests share that account.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'paper',
      testMatch: /\.spec\.ts/,
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1600, height: 1000 },
        storageState: 'e2e/.auth/user.json',
      },
    },
  ],
});
