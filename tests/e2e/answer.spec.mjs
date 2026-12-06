// F04: answer feedback (verdict, highlighted correct choice, explanations, next).
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { appUrl } from './helpers.mjs';

const data = JSON.parse(readFileSync('data/questions.json', 'utf8'));
const byId = Object.fromEntries(data.questions.map((q) => [q.id, q]));

async function start(page, seed = 5) {
  await page.goto(appUrl({ seed }));
  await page.getByTestId('start').click();
  return byId[await page.getByTestId('question').getAttribute('data-question-id')];
}
const choice = (page, ci) => page.locator(`[data-testid=choice][data-choice-index="${ci}"]`);

test('check is disabled until a choice is selected', async ({ page }) => {
  await start(page);
  await expect(page.getByTestId('submit')).toBeDisabled();
  await page.getByTestId('choice').first().click();
  await expect(page.getByTestId('submit')).toBeEnabled();
});

test('a correct answer is marked correct and shows every explanation', async ({ page }) => {
  const q = await start(page);
  const right = q.choices.findIndex((c) => c.correct);
  await choice(page, right).click();
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('verdict')).toHaveText('Correct');
  await expect(choice(page, right)).toHaveClass(/correct/);
  await expect(page.getByTestId('explanation')).toHaveCount(q.choices.filter((c) => c.explanation).length);
  await expect(page.locator('[data-testid=choice] input:not([disabled])')).toHaveCount(0);
});

test('a wrong answer is marked wrong and the correct choice is highlighted', async ({ page }) => {
  const q = await start(page);
  const wrong = q.choices.findIndex((c) => !c.correct);
  const right = q.choices.findIndex((c) => c.correct);
  await choice(page, wrong).click();
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('verdict')).toHaveText('Incorrect');
  await expect(choice(page, wrong)).toHaveClass(/wrong/);
  await expect(choice(page, right)).toHaveClass(/correct/);
});

test('next advances to a different question; Enter works as a shortcut', async ({ page }) => {
  const q1 = await start(page);
  await page.getByTestId('choice').first().click();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('verdict')).toBeVisible();
  await page.getByTestId('next').click();
  await expect(page.getByTestId('progress')).toHaveText(`Question 2 of ${data.questions.length}`);
  const id2 = await page.getByTestId('question').getAttribute('data-question-id');
  expect(id2).not.toBe(q1.id);
  await expect(page.getByTestId('verdict')).toHaveCount(0);
});
