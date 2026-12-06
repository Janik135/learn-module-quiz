// F06: choose scope (all / learning path / module) and number of questions.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { appUrl } from './helpers.mjs';

const data = JSON.parse(readFileSync('data/questions.json', 'utf8'));
const byId = Object.fromEntries(data.questions.map((q) => [q.id, q]));

async function answerAll(page, n, check) {
  for (let i = 0; i < n; i++) {
    const q = byId[await page.getByTestId('question').getAttribute('data-question-id')];
    check(q);
    await page.getByTestId('choice').first().click();
    await page.getByTestId('submit').click();
    await page.getByTestId('next').click();
  }
}

test('defaults to all questions', async ({ page }) => {
  await page.goto(appUrl());
  await expect(page.getByTestId('scope')).toHaveValue('all');
  await expect(page.getByTestId('count')).toHaveValue(String(data.questions.length));
  await expect(page.getByTestId('available')).toHaveText(`${data.questions.length} available`);
});

test('a learning path scope only asks questions from that path, with the chosen count', async ({ page }) => {
  const lp = data.learningPaths[3];
  const n = data.questions.filter((q) => q.learningPath === lp.uid).length;
  await page.goto(appUrl({ seed: 9 }));
  await page.getByTestId('scope').selectOption(`path:${lp.uid}`);
  await expect(page.getByTestId('available')).toHaveText(`${n} available`);
  await expect(page.getByTestId('count')).toHaveValue(String(n));
  await page.getByTestId('count').fill('4');
  await page.getByTestId('start').click();
  await expect(page.getByTestId('progress')).toHaveText('Question 1 of 4');
  await answerAll(page, 4, (q) => expect(q.learningPath).toBe(lp.uid));
  await expect(page.getByTestId('score')).toHaveText(/ \/ 4$/);
});

test('a module scope asks every question of that module exactly once', async ({ page }) => {
  const m = data.modules[10];
  const ids = data.questions.filter((q) => q.module === m.uid).map((q) => q.id);
  await page.goto(appUrl({ seed: 4 }));
  await page.getByTestId('scope').selectOption(`module:${m.uid}`);
  await page.getByTestId('start').click();
  await expect(page.getByTestId('progress')).toHaveText(`Question 1 of ${ids.length}`);
  const seen = [];
  await answerAll(page, ids.length, (q) => seen.push(q.id));
  expect([...seen].sort()).toEqual([...ids].sort());
});

test('New quiz keeps the previous scope selected', async ({ page }) => {
  const m = data.modules[0];
  await page.goto(appUrl({ seed: 2 }));
  await page.getByTestId('scope').selectOption(`module:${m.uid}`);
  await page.getByTestId('count').fill('1');
  await page.getByTestId('start').click();
  await answerAll(page, 1, () => {});
  await page.getByTestId('restart').click();
  await expect(page.getByTestId('scope')).toHaveValue(`module:${m.uid}`);
  await expect(page.getByTestId('count')).toHaveValue('1');
});
