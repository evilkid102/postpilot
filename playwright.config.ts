import { defineConfig, devices } from '@playwright/test'

const PORT = 3300
const BASE_URL = `http://localhost:${PORT}`

/**
 * End-to-end tests run against a real Next.js server and the local Supabase stack.
 * Prerequisites: `pnpm db:start` and `pnpm db:reset` (seeds the demo workspace).
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /responsive.spec.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /responsive\.spec\.ts/ },
  ],
  webServer: {
    command: `pnpm next dev --port ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    // The suite signs in many times from one IP; production keeps the strict default (10 / 10 min).
    env: { NEXT_PUBLIC_APP_URL: BASE_URL, AUTH_RATE_LIMIT: '1000' },
  },
})
