import { defineConfig } from '@playwright/test';

// Uses the locally installed Microsoft Edge, so no browser download is needed.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  reporter: [['list']],
  use: {
    channel: 'msedge',
    headless: true,
  },
});
