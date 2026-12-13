// F07: mistakes persist across reloads, can be practised, and leave when answered right.
import { test, expect } from '@playwright/test';

import { appUrl, loadExam } from './helpers.mjs';

const data = loadExam();
const byId = Object.fromEntries(data.questions.map((q) => [q.id, q]));

async function answerCurrent(page, right) {
  const q = byId[await page.getByTestId('question').getAttribute('data-question-id')];
  const ci = q.choices.findIndex((c) => c.correct === right);
  await page.locator(`[data-testid=choice][data-choice-index="${ci}"]`).click();
  await page.getByTestId('submit').click();
  await page.getByTestId('next').click();
  return q.id;
}

test('practice mistakes is disabled with no mistakes', async ({ page }) => {
  await page.goto(appUrl());
  await expect(page.getByTestId('mistakes-count')).toHaveText('0');
  await expect(page.getByTestId('practice-mistakes')).toBeDisabled();
});

test('wrong answers are saved, survive a reload, and correct answers remove them', async ({ page }) => {
  await page.goto(appUrl({ seed: 21, count: 4 }));
  await page.getByTestId('start').click();
  const wrong = [];
  wrong.push(await answerCurrent(page, false));
  await answerCurrent(page, true);
  wrong.push(await answerCurrent(page, false));
  await answerCurrent(page, true);
  await expect(page.getByTestId('mistakes-count')).toHaveText('2'); // on the results screen

  await page.reload();
  await expect(page.getByTestId('mistakes-count')).toHaveText('2');
  await page.getByTestId('practice-mistakes').click();
  await expect(page.getByTestId('progress')).toHaveText('Question 1 of 2');
  const first = await answerCurrent(page, true);   // fixed: leaves the list
  const second = await answerCurrent(page, false); // still wrong: stays
  expect([first, second].sort()).toEqual([...wrong].sort());

  await expect(page.getByTestId('mistakes-count')).toHaveText('1');
  await page.reload();
  await expect(page.getByTestId('mistakes-count')).toHaveText('1');
  await page.getByTestId('practice-mistakes').click();
  await expect(page.getByTestId('question')).toHaveAttribute('data-question-id', second);
});

test('clear mistakes empties the list after a confirmation', async ({ page }) => {
  await page.goto(appUrl({ seed: 5, count: 1 }));
  await page.getByTestId('start').click();
  await answerCurrent(page, false);
  await page.getByTestId('restart').click();
  await expect(page.getByTestId('mistakes-count')).toHaveText('1');

  await page.getByTestId('clear-mistakes').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Keep mistakes' }).click();
  await expect(page.getByTestId('mistakes-count')).toHaveText('1');

  await page.getByTestId('clear-mistakes').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Clear mistakes' }).click();
  await expect(page.getByTestId('mistakes-count')).toHaveText('0');
  await expect(page.getByTestId('practice-mistakes')).toBeDisabled();
});

test('mistakes have their own section on the start page, apart from the new quiz', async ({ page }) => {
  await page.goto(appUrl());
  await expect(page.getByTestId('mistakes-card').getByTestId('practice-mistakes')).toBeVisible();
  await expect(page.getByTestId('new-quiz-card').getByTestId('start')).toBeVisible();
  await expect(page.getByTestId('new-quiz-card').getByTestId('practice-mistakes')).toHaveCount(0);
});
