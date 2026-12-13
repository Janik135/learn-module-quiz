// F14: earlier questions can be reviewed read-only during a quiz.
import { test, expect } from '@playwright/test';
import { answerCurrent, appUrl, loadExam } from './helpers.mjs';

const data = loadExam();
const currentId = (page) => page.getByTestId('question').getAttribute('data-question-id');

async function start(page, count = 4) {
  await page.goto(appUrl({ seed: 11, count }));
  await page.getByTestId('start').click();
}

test('the first question has no Back button', async ({ page }) => {
  await start(page);
  await expect(page.getByTestId('question')).toBeVisible();
  await expect(page.getByTestId('back')).toHaveCount(0);
});

test('Back shows the earlier question read-only with the given answer and explanations', async ({ page }) => {
  await start(page);
  const id = await answerCurrent(page, data, false, { next: false });
  const given = await page.locator('[data-testid=choice]:has(input:checked)').getAttribute('data-choice-index');
  const explanations = await page.getByTestId('explanation').allTextContents();
  await page.getByTestId('next').click();
  await page.getByTestId('back').click();

  await expect(page.getByTestId('progress')).toHaveText('Question 1 of 4');
  expect(await currentId(page)).toBe(id);
  await expect(page.locator(`[data-testid=choice][data-choice-index="${given}"] input`)).toBeChecked();
  await expect(page.locator('input[name=choice]:not(:disabled)')).toHaveCount(0);
  await expect(page.getByTestId('verdict')).toHaveText('Incorrect');
  expect(await page.getByTestId('explanation').allTextContents()).toEqual(explanations);
  await expect(page.getByTestId('submit')).toBeHidden();
});

test('Next question walks forward to the open question, and the score is unchanged', async ({ page }) => {
  await start(page);
  await answerCurrent(page, data, true);
  await answerCurrent(page, data, false);
  const open = await currentId(page);
  await page.getByTestId('back').click();
  await page.getByTestId('back').click();
  await expect(page.getByTestId('progress')).toHaveText('Question 1 of 4');
  await page.getByTestId('next').click();
  await expect(page.getByTestId('progress')).toHaveText('Question 2 of 4');
  await page.getByTestId('next').click();
  expect(await currentId(page)).toBe(open);
  await expect(page.getByTestId('submit')).toBeVisible();

  await answerCurrent(page, data, true);
  await answerCurrent(page, data, true);
  await expect(page.getByTestId('score')).toHaveText('3 / 4');
  await expect(page.getByTestId('mistakes-count')).toHaveText('1');
});

test('going back from the answered last question still leads to the results', async ({ page }) => {
  await start(page, 2);
  await answerCurrent(page, data, true);
  await answerCurrent(page, data, true, { next: false });
  await page.getByTestId('back').click();
  await expect(page.getByTestId('next')).toHaveText('Next question');
  await page.getByTestId('next').click();
  await expect(page.getByTestId('next')).toHaveText('See results');
  await page.getByTestId('next').click();
  await expect(page.getByTestId('score')).toHaveText('2 / 2');
});

test('Back works in a continued quiz, and leaving during a review keeps the position', async ({ page }) => {
  await start(page);
  const first = await answerCurrent(page, data, true);
  await answerCurrent(page, data, true);
  await page.reload();
  await page.getByTestId('continue').click();
  await page.getByTestId('back').click();
  await page.getByTestId('back').click();
  expect(await currentId(page)).toBe(first);
  await page.getByTestId('to-start').click();
  await expect(page.getByTestId('continue-info')).toContainText('Question 3 of 4');
});

test('Enter goes to the next question during a review', async ({ page }) => {
  await start(page);
  await answerCurrent(page, data, true);
  await page.getByTestId('back').click();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('progress')).toHaveText('Question 2 of 4');
});
