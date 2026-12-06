// F03: one question at a time, shuffled questions and choices, reproducible with ?seed.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { appUrl } from './helpers.mjs';

const data = JSON.parse(readFileSync('data/questions.json', 'utf8'));
const byId = Object.fromEntries(data.questions.map((q) => [q.id, q]));

async function firstQuestion(page, seed) {
  await page.goto(appUrl({ seed }));
  await page.getByTestId('start').click();
  const card = page.getByTestId('question');
  await expect(card).toHaveCount(1);
  const id = await card.getAttribute('data-question-id');
  const order = await page.getByTestId('choice').evaluateAll((els) => els.map((e) => Number(e.dataset.choiceIndex)));
  return { id, order };
}

test('shows exactly one question with all its choices', async ({ page }) => {
  const { id, order } = await firstQuestion(page, 1);
  await expect(page.getByTestId('progress')).toHaveText(`Question 1 of ${data.questions.length}`);
  const q = byId[id];
  expect(q).toBeTruthy();
  expect([...order].sort()).toEqual(q.choices.map((_, i) => i));
  await expect(page.getByTestId('question-text')).toContainText(q.text.replace(/`/g, '').slice(0, 30));
});

test('same seed gives the same order; different seeds shuffle questions and choices', async ({ page }) => {
  const a = await firstQuestion(page, 11);
  const b = await firstQuestion(page, 11);
  expect(b).toEqual(a);

  const runs = [];
  for (let seed = 1; seed <= 8; seed++) runs.push(await firstQuestion(page, seed));
  expect(new Set(runs.map((r) => r.id)).size).toBeGreaterThan(1);
  expect(runs.some((r) => r.order.join() !== [...r.order].sort().join())).toBe(true);
});
