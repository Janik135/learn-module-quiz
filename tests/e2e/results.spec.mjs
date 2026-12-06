// F05: results screen with score and per-learning-path breakdown.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { appUrl } from './helpers.mjs';

const data = JSON.parse(readFileSync('data/questions.json', 'utf8'));
const byId = Object.fromEntries(data.questions.map((q) => [q.id, q]));
const pathTitle = Object.fromEntries(data.learningPaths.map((l) => [l.uid, l.title]));

test('score and breakdown match the answers given', async ({ page }) => {
  const N = 6;
  await page.goto(appUrl({ seed: 3, count: N }));
  await page.getByTestId('start').click();

  const perPath = {};
  let correct = 0;
  for (let i = 0; i < N; i++) {
    await expect(page.getByTestId('progress')).toHaveText(`Question ${i + 1} of ${N}`);
    const q = byId[await page.getByTestId('question').getAttribute('data-question-id')];
    const answerRight = i % 2 === 0; // alternate right / wrong
    const ci = q.choices.findIndex((c) => c.correct === answerRight);
    await page.locator(`[data-testid=choice][data-choice-index="${ci}"]`).click();
    await page.getByTestId('submit').click();
    const p = (perPath[q.learningPath] ??= { c: 0, t: 0 });
    p.t++;
    if (answerRight) { p.c++; correct++; }
    await expect(page.getByTestId('next')).toHaveText(i === N - 1 ? 'See results' : 'Next question');
    await page.getByTestId('next').click();
  }

  await expect(page.getByTestId('score')).toHaveText(`${correct} / ${N}`);
  await expect(page.getByTestId('percent')).toHaveText(`${Math.round((100 * correct) / N)}% correct`);
  const rows = page.getByTestId('path-row');
  await expect(rows).toHaveCount(Object.keys(perPath).length);
  for (const [uid, p] of Object.entries(perPath)) {
    await expect(rows.filter({ hasText: pathTitle[uid] })).toContainText(`${p.c} / ${p.t}`);
  }

  await page.getByTestId('restart').click();
  await expect(page.getByTestId('start')).toBeVisible();
});
