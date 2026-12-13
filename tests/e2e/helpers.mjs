import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** Exam used by the single-exam specs (F03-F08). */
export const EXAM = 'AI-200';

/** Parsed data/exams/<code>.json. */
export function loadExam(code = EXAM) {
  return JSON.parse(readFileSync(`data/exams/${code}.json`, 'utf8'));
}

/** Parsed exam manifest. */
export function loadManifest() {
  return JSON.parse(readFileSync('data/exams/index.json', 'utf8'));
}

/**
 * file:// URL of the app with query parameters (e.g. { seed: 1 }).
 * `exam` defaults to EXAM; pass { exam: null } to omit it.
 */
export function appUrl(params = {}) {
  const url = pathToFileURL(path.resolve('app/index.html'));
  const all = { exam: EXAM, ...params };
  for (const [k, v] of Object.entries(all)) if (v !== null && v !== undefined) url.searchParams.set(k, String(v));
  return url.href;
}

/**
 * Answers the question on screen right or wrong and goes to the next one.
 * Pass { next: false } to stay on the feedback. Returns the question id.
 */
export async function answerCurrent(page, data, right, { next = true } = {}) {
  const id = await page.getByTestId('question').getAttribute('data-question-id');
  const q = data.questions.find((x) => x.id === id);
  const wanted = q.choices.flatMap((c, i) => (c.correct ? [i] : []));
  const picks = right ? wanted : [q.choices.findIndex((c) => !c.correct)];
  for (const ci of picks) await page.locator(`[data-testid=choice][data-choice-index="${ci}"]`).click();
  await page.getByTestId('submit').click();
  if (next) await page.getByTestId('next').click();
  return id;
}
