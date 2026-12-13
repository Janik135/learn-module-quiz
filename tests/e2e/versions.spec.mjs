// F15: after versioning (as in the deploy), every script and style is requested with the version.
import { cpSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { createServer } from '../../scripts/serve.mjs';
import { versionAssets } from '../../scripts/version-assets.mjs';

test('all files, including exam data loaded on demand, use the same version', async ({ page }, testInfo) => {
  const dir = testInfo.outputPath('app');
  cpSync('app', dir, { recursive: true });
  const version = versionAssets(dir);
  const server = createServer(dir);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const assets = [];
    page.on('request', (r) => { if (/\.(js|css)(\?|$)/.test(r.url())) assets.push(new URL(r.url())); });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.getByTestId('exam').selectOption('SC-900');
    await expect(page.getByTestId('title')).toHaveText('SC-900 practice quiz');
    expect(assets.map((u) => u.pathname)).toEqual(expect.arrayContaining(
      ['/styles.css', '/app.js', '/quiz-core.js', '/data/index.js', '/data/AI-200.js', '/data/SC-900.js']));
    expect(assets.filter((u) => u.search !== `?v=${version}`).map(String)).toEqual([]);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
