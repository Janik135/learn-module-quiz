// F10: exam picker, on-demand data loading, remembered exam, per-exam mistakes.
import { test, expect } from '@playwright/test';
import { appUrl, loadExam, loadManifest } from './helpers.mjs';

const manifest = loadManifest();
const OTHER = 'AZ-900';
const other = loadExam(OTHER);

async function answerFirstWrong(page, data) {
  const byId = Object.fromEntries(data.questions.map((q) => [q.id, q]));
  await page.getByTestId('start').click();
  const q = byId[await page.getByTestId('question').getAttribute('data-question-id')];
  expect(q, 'question belongs to the selected exam').toBeTruthy();
  await page.locator(`[data-testid=choice][data-choice-index="${q.choices.findIndex((c) => !c.correct)}"]`).click();
  await page.getByTestId('submit').click();
  await page.getByTestId('next').click();
}

test('picker lists every exam in the manifest with question counts; default is AI-200', async ({ page }) => {
  await page.goto(appUrl({ exam: null }));
  const picker = page.getByTestId('exam');
  await expect(picker).toHaveValue('AI-200');
  await expect(picker.locator('option')).toHaveCount(manifest.length);
  const first = manifest[0];
  await expect(picker.locator(`option[value="${first.exam}"]`)).toContainText(`${first.exam} · ${first.title} (${first.questions} questions)`);
  await expect(page.getByTestId('title')).toHaveText('AI-200 practice quiz');
});

test('choosing an exam loads its questions and modules', async ({ page }) => {
  await page.goto(appUrl({ exam: null, seed: 3 }));
  await page.getByTestId('exam').selectOption(OTHER);
  await expect(page.getByTestId('title')).toHaveText(`${OTHER} practice quiz`);
  await expect(page.getByTestId('available')).toHaveText(`${other.questions.length} available`);
  await expect(page.getByTestId('scope').locator('optgroup')).toHaveCount(other.learningPaths.length);
  const ids = new Set(other.questions.map((q) => q.id));
  await page.getByTestId('count').fill('3');
  await page.getByTestId('start').click();
  for (let i = 0; i < 3; i++) {
    expect(ids.has(await page.getByTestId('question').getAttribute('data-question-id'))).toBe(true);
    await page.getByTestId('choice').first().click();
    await page.getByTestId('submit').click();
    await page.getByTestId('next').click();
  }
  await expect(page.getByTestId('score')).toHaveText(/ \/ 3$/);
});

test('?exam= preselects, and the last exam is remembered without it', async ({ page }) => {
  await page.goto(appUrl({ exam: 'sc-900' }));
  await expect(page.getByTestId('exam')).toHaveValue('SC-900');
  await page.goto(appUrl({ exam: null }));
  await expect(page.getByTestId('exam')).toHaveValue('SC-900');
  await page.goto(appUrl({ exam: 'XX-999' }));
  await expect(page.getByTestId('exam')).toHaveValue('SC-900');
});

test('mistakes are kept per exam', async ({ page }) => {
  await page.goto(appUrl({ exam: OTHER, seed: 4, count: 1 }));
  await answerFirstWrong(page, other);
  await expect(page.getByTestId('mistakes-count')).toHaveText('1');
  await page.getByTestId('restart').click();
  await page.getByTestId('exam').selectOption('AI-200');
  await expect(page.getByTestId('mistakes-count')).toHaveText('0');
  await page.getByTestId('exam').selectOption(OTHER);
  await expect(page.getByTestId('mistakes-count')).toHaveText('1');
});

test('AI-200 mistakes saved by the single-exam version are migrated', async ({ page }) => {
  const ai = loadExam('AI-200');
  await page.addInitScript((id) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('ai200-quiz.mistakes.v1', JSON.stringify([id]));
      sessionStorage.setItem('seeded', '1');
    }
  }, ai.questions[0].id);
  await page.goto(appUrl({ exam: 'AI-200' }));
  await expect(page.getByTestId('mistakes-count')).toHaveText('1');
  expect(await page.evaluate(() => localStorage.getItem('ai200-quiz.mistakes.v1'))).toBeNull();
});

test('exams with partial coverage say so', async ({ page }) => {
  const partial = manifest.find((e) => e.modulesTotal > e.modules);
  test.skip(!partial, 'every exam has full coverage');
  await page.goto(appUrl({ exam: partial.exam }));
  await expect(page.getByTestId('coverage')).toHaveText(`Covers ${partial.modules} of ${partial.modulesTotal} modules; the others have no public assessment.`);
});

test('long exam titles do not overflow the card, on desktop and phone widths', async ({ page }) => {
  const longest = [...manifest].sort((a, b) => b.title.length - a.title.length)[0];
  for (const width of [900, 380]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(appUrl({ exam: longest.exam }));
    const [selectRight, cardRight] = await page.evaluate(() => [
      Math.max(...[...document.querySelectorAll('.card select')].map((s) => s.getBoundingClientRect().right)),
      document.querySelector('.card').getBoundingClientRect().right,
    ]);
    expect(selectRight, `selects fit inside the card at ${width}px`).toBeLessThanOrEqual(cardRight);
  }
});
