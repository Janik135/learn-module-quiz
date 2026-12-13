// Initialization smoke test: proves the E2E runner can open the app in Edge.
import { test, expect } from '@playwright/test';
import { appUrl } from './helpers.mjs';

test('app page opens without script errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(appUrl());
  await expect(page).toHaveTitle(/AI-200/);
  expect(errors).toEqual([]);
});

test('the page content keeps a gap to the header', async ({ page }) => {
  await page.goto(appUrl());
  const gap = await page.evaluate(() =>
    document.querySelector('h1').getBoundingClientRect().top - document.querySelector('.top').getBoundingClientRect().bottom);
  expect(gap).toBeGreaterThanOrEqual(20);
});
