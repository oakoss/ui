import { defineConfig, devices } from '@playwright/test';

const port = 4320;
const isCi = process.env.CI !== undefined && process.env.CI !== '';

export default defineConfig({
  forbidOnly: isCi,
  // CI's shards split by test only then; the accessibility file holds most.
  fullyParallel: true,
  // Ends a hang in time to report and upload it, before the job's own limit.
  globalTimeout: isCi ? 8 * 60 * 1000 : 0,
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // The docs shell changes below md and xl, so every page is checked at a
    // phone's width too.
    {
      grep: /passes axe on/u,
      name: 'phone',
      testMatch: 'a11y.spec.ts',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { height: 812, width: 375 },
      },
    },
  ],
  reporter: isCi ? 'github' : 'list',
  retries: isCi ? 1 : 0,
  testDir: 'e2e',
  use: {
    baseURL: `http://localhost:${port}`,
    screenshot: 'only-on-failure',
    // A retry's trace would show the attempt that passed.
    trace: isCi ? 'retain-on-first-failure' : 'off',
  },
  webServer: {
    // Cloudflare's own server, for its redirects, headers and 404s.
    command: `wrangler dev --port ${port} --show-interactive-dev-session=false`,
    env: { WRANGLER_SEND_METRICS: 'false' },
    reuseExistingServer: !isCi,
    url: `http://localhost:${port}`,
  },
});
