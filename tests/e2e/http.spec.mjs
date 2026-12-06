// F11: the app works when served over HTTP (as on GitHub Pages).
import { test, expect } from '@playwright/test';
import { createServer } from '../../scripts/serve.mjs';
import { loadExam } from './helpers.mjs';

let server;
let base;
test.beforeAll(async () => {
  server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/`;
});
test.afterAll(async () => { await new Promise((r) => server.close(r)); });

test('loads, switches exams on demand and runs a quiz over HTTP without errors', async ({ page }) => {
  const errors = [];
  const failed = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });

  await page.goto(`${base}?seed=2`);
  await expect(page.getByTestId('exam')).toHaveValue('AI-200');

  const sc = loadExam('SC-900');
  const dataRequest = page.waitForRequest((r) => r.url().endsWith('/data/SC-900.js'));
  await page.getByTestId('exam').selectOption('SC-900');
  await dataRequest;
  await expect(page.getByTestId('available')).toHaveText(`${sc.questions.length} available`);

  await page.getByTestId('count').fill('1');
  await page.getByTestId('start').click();
  await page.getByTestId('choice').first().click();
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('verdict')).toBeVisible();
  await page.getByTestId('next').click();
  await expect(page.getByTestId('score')).toHaveText(/ \/ 1$/);

  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
});

test('unknown paths return 404 and cannot escape app/', async ({ request }) => {
  expect((await request.get(`${base}nope.js`)).status()).toBe(404);
  expect((await request.get(`${base}..%2Fpackage.json`)).status()).not.toBe(200);
});
