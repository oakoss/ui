import { defineConfig, devices } from '@playwright/test';

const port = 4320;
const isCi = process.env.CI !== undefined && process.env.CI !== '';

export default defineConfig({
  forbidOnly: isCi,
  // The accessibility file holds most of the tests, and one file otherwise
  // runs on one worker.
  fullyParallel: true,
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // The docs shell changes below md and xl, so every page is checked at a
    // phone's width too. Colors don't change with width: light only.
    {
      grep: /light theme passes axe on/u,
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
  use: { baseURL: `http://localhost:${port}` },
  // GitHub's runners have four cores, and Playwright takes half by default.
  ...(isCi && { workers: 4 }),
  webServer: {
    // Cloudflare's own server, for its redirects, headers and 404s.
    command: `wrangler dev --port ${port} --show-interactive-dev-session=false`,
    env: { WRANGLER_SEND_METRICS: 'false' },
    reuseExistingServer: !isCi,
    url: `http://localhost:${port}`,
  },
});
