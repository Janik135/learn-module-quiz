// F09: multi-exam import helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { examCourses, selectExams, shouldReplace, pickKnowledgeCheckSlug } from '../../src/learn.mjs';

const course = (n, lps = ['lp.a']) => ({ course_number: n, title: `T ${n}`, study_guide: lps.map((uid) => ({ uid, type: 'learningPath' })) });

test('examCourses keeps exam-prep courses with learning paths, sorted by exam', () => {
  const catalog = { courses: [
    course('AZ-104T00'), course('AI-200T00', ['x', 'y']), course('AB-6002'),
    course('MB-230T01'), { course_number: 'DP-900T00', title: 'no paths', study_guide: [] }, course(''),
  ] };
  const exams = examCourses(catalog);
  assert.deepEqual(exams.map((e) => [e.exam, e.course]), [['AI-200', 'AI-200T00'], ['AZ-104', 'AZ-104T00'], ['MB-230', 'MB-230T01']]);
  assert.deepEqual(exams[0].learningPaths, ['x', 'y']);
});

test('examCourses finds AI-200 in the real course fixture', () => {
  const exams = examCourses(JSON.parse(readFileSync(new URL('../fixtures/catalog-course.json', import.meta.url), 'utf8')));
  assert.equal(exams.length, 1);
  assert.equal(exams[0].exam, 'AI-200');
  assert.equal(exams[0].learningPaths.length, 9);
});

test('selectExams filters by exam or course code and rejects unknown codes', () => {
  const exams = examCourses({ courses: [course('AZ-104T00'), course('AI-200T00')] });
  assert.equal(selectExams(exams, []).length, 2);
  assert.deepEqual(selectExams(exams, ['ai-200']).map((e) => e.exam), ['AI-200']);
  assert.deepEqual(selectExams(exams, ['AZ-104T00']).map((e) => e.exam), ['AZ-104']);
  assert.throws(() => selectExams(exams, ['XX-999']), /unknown exam.*XX-999.*Known: AI-200 AZ-104/);
});

test('shouldReplace refuses empty imports and drops over 25%', () => {
  assert.equal(shouldReplace(0, 10), true);
  assert.equal(shouldReplace(100, 75), true);
  assert.equal(shouldReplace(100, 74), false);
  assert.equal(shouldReplace(100, 0), false);
  assert.equal(shouldReplace(0, 0), false);
});

test('pickKnowledgeCheckSlug uses position, or falls back to the slug name', () => {
  const units = ['m.intro', 'm.knowledge-check', 'm.summary'];
  assert.equal(pickKnowledgeCheckSlug(units, ['1-intro', '2-quiz-time', '3-summary']), '2-quiz-time');
  assert.equal(pickKnowledgeCheckSlug(units, ['1-intro', '2-knowledge-check']), '2-knowledge-check');
  assert.equal(pickKnowledgeCheckSlug(units, ['1-intro', '2-summary']), null);
  assert.equal(pickKnowledgeCheckSlug(['m.intro'], ['1-intro']), null);
});
