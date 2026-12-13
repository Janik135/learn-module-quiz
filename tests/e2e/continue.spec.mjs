// F13: an unfinished quiz is saved per exam and can be continued from the start page.
import { test, expect } from '@playwright/test';
import { answerCurrent, appUrl, loadExam } from './helpers.mjs';

const data = loadExam();
const KEY = 'learn-quiz.session.AI-200';

const currentId = (page) => page.getByTestId('question').getAttribute('data-question-id');
const choiceOrder = (page) => page.getByTestId('choice').evaluateAll((els) => els.map((e) => e.dataset.choiceIndex));

/** Starts a quiz and answers the first two questions: right, wrong. */
async function startAndAnswerTwo(page, params = {}) {
  await page.goto(appUrl({ seed: 11, count: 5, ...params }));
  await page.getByTestId('start').click();
  await answerCurrent(page, data, true);
  await answerCurrent(page, data, false);
}

test('there is nothing to continue on a first visit', async ({ page }) => {
  await page.goto(appUrl());
  await expect(page.getByTestId('start')).toBeVisible();
  await expect(page.getByTestId('continue')).toHaveCount(0);
});

test('leaving for the start page and continuing resumes the same question with the score intact', async ({ page }) => {
  await startAndAnswerTwo(page);
  const id = await currentId(page);
  const order = await choiceOrder(page);
  await page.getByTestId('to-start').click();
  await expect(page.getByTestId('continue-info')).toHaveText('Question 3 of 5, 1 of 2 correct so far.');

  await page.getByTestId('continue').click();
  await expect(page.getByTestId('progress')).toHaveText('Question 3 of 5');
  expect(await currentId(page)).toBe(id);
  expect(await choiceOrder(page)).toEqual(order);
  for (let i = 0; i < 3; i++) await answerCurrent(page, data, true);
  await expect(page.getByTestId('score')).toHaveText('4 / 5');
});

test('an unfinished quiz survives a reload, and finishing it removes it', async ({ page }) => {
  await startAndAnswerTwo(page);
  const id = await currentId(page);
  await page.reload();
  await page.getByTestId('continue').click();
  expect(await currentId(page)).toBe(id);
  for (let i = 0; i < 3; i++) await answerCurrent(page, data, true);
  await page.getByTestId('restart').click();
  await expect(page.getByTestId('start')).toBeVisible();
  await expect(page.getByTestId('continue')).toHaveCount(0);
});

test('leaving after the last answer offers the results', async ({ page }) => {
  await page.goto(appUrl({ seed: 11, count: 1 }));
  await page.getByTestId('start').click();
  await answerCurrent(page, data, true, { next: false });
  await page.getByTestId('to-start').click();
  await expect(page.getByTestId('continue-info')).toHaveText('All questions answered, 1 of 1 correct.');
  await expect(page.getByTestId('continue')).toHaveText('See results');
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('score')).toHaveText('1 / 1');
});

test('each exam keeps its own unfinished quiz', async ({ page }) => {
  await startAndAnswerTwo(page);
  await page.getByTestId('to-start').click();
  await page.getByTestId('exam').selectOption('AZ-900');
  await expect(page.getByTestId('title')).toHaveText('AZ-900 practice quiz');
  await expect(page.getByTestId('continue')).toHaveCount(0);
  await page.getByTestId('exam').selectOption('AI-200');
  await expect(page.getByTestId('continue-info')).toContainText('Question 3 of 5');
});

test('a new quiz replaces the saved one with its first answer, not before', async ({ page }) => {
  await startAndAnswerTwo(page);
  await page.getByTestId('to-start').click();
  await page.getByTestId('count').fill('4');
  await page.getByTestId('start').click();
  await page.getByTestId('to-start').click();
  await expect(page.getByTestId('continue-info')).toContainText('Question 3 of 5');

  await page.getByTestId('count').fill('4');
  await page.getByTestId('start').click();
  await answerCurrent(page, data, true);
  await page.getByTestId('to-start').click();
  await expect(page.getByTestId('continue-info')).toHaveText('Question 2 of 4, 1 of 1 correct so far.');
});

test('questions that changed since the quiz was saved are removed with a note', async ({ page }) => {
  await startAndAnswerTwo(page);
  await page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key));
    s.items[3].fp = 'changed';
    localStorage.setItem(key, JSON.stringify(s));
  }, KEY);
  await page.reload();
  await expect(page.getByTestId('continue-info')).toContainText('Question 3 of 4');
  await expect(page.getByTestId('continue-dropped')).toContainText('1 question changed');
});

test('broken saved data is ignored', async ({ page }) => {
  await page.goto(appUrl());
  await page.evaluate((key) => localStorage.setItem(key, '{broken'), KEY);
  await page.reload();
  await expect(page.getByTestId('start')).toBeVisible();
  await expect(page.getByTestId('continue')).toHaveCount(0);
});

test('Enter on the focused Start page button leaves the quiz', async ({ page }) => {
  await startAndAnswerTwo(page);
  await page.getByTestId('choice').first().click();
  await page.getByTestId('to-start').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('continue-info')).toContainText('Question 3 of 5');
});

test('practicing mistakes leaves the unfinished quiz untouched', async ({ page }) => {
  await startAndAnswerTwo(page);
  await page.getByTestId('to-start').click();
  await page.getByTestId('practice-mistakes').click();
  await expect(page.getByTestId('progress')).toHaveText('Question 1 of 1');
  await answerCurrent(page, data, true, { next: false });
  await page.getByTestId('to-start').click();
  await expect(page.getByTestId('continue-info')).toContainText('Question 3 of 5');
  await expect(page.getByTestId('mistakes-count')).toHaveText('0');
});

test('finishing a mistakes practice keeps the unfinished quiz', async ({ page }) => {
  await startAndAnswerTwo(page);
  await page.getByTestId('to-start').click();
  await page.getByTestId('practice-mistakes').click();
  await answerCurrent(page, data, true);
  await page.getByTestId('restart').click();
  await expect(page.getByTestId('continue-info')).toContainText('Question 3 of 5');
});

test('Discard removes the unfinished quiz after a confirmation and keeps the mistakes', async ({ page }) => {
  await startAndAnswerTwo(page);
  await page.getByTestId('to-start').click();

  await page.getByTestId('discard').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Keep quiz' }).click();
  await expect(page.getByTestId('continue')).toBeVisible();

  await page.getByTestId('discard').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Discard quiz' }).click();
  await expect(page.getByTestId('continue')).toHaveCount(0);
  await expect(page.getByTestId('mistakes-count')).toHaveText('1');
  await page.reload();
  await expect(page.getByTestId('start')).toBeVisible();
  await expect(page.getByTestId('continue')).toHaveCount(0);
});

for (const key of ['Enter', 'Escape']) {
  test(`${key} in the confirmation dialog keeps the quiz`, async ({ page }) => {
    await startAndAnswerTwo(page);
    await page.getByTestId('to-start').click();
    await page.getByTestId('discard').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press(key);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('continue')).toBeVisible();
  });
}

test('the confirmation dialog is centered and fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 380, height: 800 });
  await startAndAnswerTwo(page);
  await page.getByTestId('to-start').click();
  await page.getByTestId('discard').click();
  const box = await page.getByRole('dialog').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(380);
  expect(Math.abs(box.y + box.height / 2 - 400)).toBeLessThan(5);
});
