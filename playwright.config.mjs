import { defineConfig } from '@playwright/test';

// Uses the locally installed Microsoft Edge, so no browser download is needed.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  workers: 4,
  reporter: [['list']],
  use: {
    // Local default: the installed Edge. CI sets PW_CHANNEL=chromium (see .github/workflows/pages.yml).
    channel: process.env.PW_CHANNEL ?? 'msedge',
    headless: true,
  },
});
