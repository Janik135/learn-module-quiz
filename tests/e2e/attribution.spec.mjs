// F08: CC BY 4.0 attribution and a source link for every question.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { appUrl } from './helpers.mjs';

const data = JSON.parse(readFileSync('data/questions.json', 'utf8'));
const byId = Object.fromEntries(data.questions.map((q) => [q.id, q]));
const modById = Object.fromEntries(data.modules.map((m) => [m.uid, m]));

test('footer credits Microsoft Learn under CC BY 4.0 on every screen', async ({ page }) => {
  await page.goto(appUrl({ seed: 1, count: 1 }));
  const credit = page.getByTestId('attribution');
  await expect(credit).toContainText('Microsoft Learn');
  await expect(credit.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
  await page.getByTestId('start').click();
  await expect(credit).toBeVisible();
});

test('each question links to its Microsoft Learn module assessment', async ({ page }) => {
  await page.goto(appUrl({ seed: 8, count: 3 }));
  await page.getByTestId('start').click();
  for (let i = 0; i < 3; i++) {
    const q = byId[await page.getByTestId('question').getAttribute('data-question-id')];
    const m = modById[q.module];
    const link = page.getByTestId('source-link');
    await expect(link).toHaveText(m.title);
    await expect(link).toHaveAttribute('href', m.unitUrl);
    expect(m.unitUrl).toMatch(/^https:\/\/learn\.microsoft\.com\/en-us\/training\/modules\/.+\/\d+-[a-z-]+$/);
    await page.getByTestId('choice').first().click();
    await page.getByTestId('submit').click();
    await page.getByTestId('next').click();
  }
});
