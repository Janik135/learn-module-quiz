// Pure quiz logic (app/quiz-core.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const QuizCore = createRequire(import.meta.url)('../../app/quiz-core.js');
const { rng, shuffle, createSession, renderInline } = QuizCore;

const q = (id, n = 3, correct = [0]) => ({
  id, module: 'm', learningPath: 'lp', text: id,
  choices: Array.from({ length: n }, (_, i) => ({ text: `${id}-${i}`, correct: correct.includes(i), explanation: '' })),
  multi: correct.length > 1,
});
const pool = Array.from({ length: 20 }, (_, i) => q(`q${i}`));

// --- F03: shuffling ---------------------------------------------------------
test('rng is deterministic per seed and differs across seeds', () => {
  const a = rng(42), b = rng(42), c = rng(43);
  const sa = [a(), a(), a()], sb = [b(), b(), b()], sc = [c(), c(), c()];
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  for (const x of sa) assert.ok(x >= 0 && x < 1);
});

test('shuffle is a permutation and does not mutate its input', () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8];
  const out = shuffle(input, rng(1));
  assert.deepEqual(input, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual([...out].sort((x, y) => x - y), input);
  assert.notDeepEqual(out, input);
});

test('session shuffles questions and choices reproducibly', () => {
  const s1 = createSession(pool, { random: rng(7) });
  const s2 = createSession(pool, { random: rng(7) });
  const s3 = createSession(pool, { random: rng(8) });
  const ids = (s) => s.items.map((i) => i.question.id);
  assert.deepEqual(ids(s1), ids(s2));
  assert.notDeepEqual(ids(s1), ids(s3));
  assert.notDeepEqual(ids(s1), pool.map((x) => x.id));
  assert.equal(s1.index, 0);
  for (const item of s1.items) assert.deepEqual([...item.order].sort(), [0, 1, 2]);
  assert.ok(s1.items.some((item) => item.order.join() !== '0,1,2'), 'some choice order is shuffled');
});

test('session respects count and never repeats a question', () => {
  const s = createSession(pool, { random: rng(3), count: 5 });
  assert.equal(s.items.length, 5);
  assert.equal(new Set(s.items.map((i) => i.question.id)).size, 5);
  assert.equal(createSession(pool, { random: rng(3), count: 999 }).items.length, 20);
});

test('renderInline escapes HTML placeholders and renders inline code', () => {
  assert.equal(renderInline('Use `kubectl logs <pod-name>` & retry'), 'Use <code>kubectl logs &lt;pod-name&gt;</code> &amp; retry');
  assert.equal(renderInline('<script>x</script>'), '&lt;script&gt;x&lt;/script&gt;');
});

test('renderInline renders bold and italic, but not inside code or identifiers', () => {
  assert.equal(renderInline('Check **C:\\Folder1** now'), 'Check <strong>C:\\Folder1</strong> now');
  assert.equal(renderInline('the CPU _capacity_ of'), 'the CPU <em>capacity</em> of');
  assert.equal(renderInline('What are *embeddings*?'), 'What are <em>embeddings</em>?');
  assert.equal(renderInline('Set AZURE_CLIENT_ID and MY_VAR'), 'Set AZURE_CLIENT_ID and MY_VAR');
  assert.equal(renderInline('Run `a_b_c *x*` here'), 'Run <code>a_b_c *x*</code> here');
  assert.equal(renderInline('2 * 3 * 4'), '2 * 3 * 4');
});

// --- F04: grading -----------------------------------------------------------
test('isCorrect needs exactly the correct set, for single and multi answers', () => {
  const single = q('s', 3, [1]);
  assert.equal(QuizCore.isCorrect(single, [1]), true);
  assert.equal(QuizCore.isCorrect(single, [0]), false);
  assert.equal(QuizCore.isCorrect(single, []), false);
  const multi = q('m', 4, [0, 2]);
  assert.equal(QuizCore.isCorrect(multi, [2, 0]), true);
  assert.equal(QuizCore.isCorrect(multi, [0]), false);
  assert.equal(QuizCore.isCorrect(multi, [0, 1, 2]), false);
});

test('answer records once per question and next advances until finished', () => {
  const s = createSession([q('a'), q('b')], { random: rng(1) });
  assert.equal(QuizCore.answer(s, [0]), true);
  assert.throws(() => QuizCore.answer(s, [1]), /already answered/);
  assert.equal(QuizCore.next(s), true);
  assert.equal(QuizCore.answer(s, [2]), false);
  assert.equal(QuizCore.next(s), false);
  assert.equal(s.finished, true);
  assert.deepEqual(s.items.map((i) => i.answer.correct), [true, false]);
});

// --- F05: summary -----------------------------------------------------------
test('summarize counts overall and per learning path, skipping empty paths', () => {
  const qs = [q('a'), q('b'), { ...q('c'), learningPath: 'lp2' }];
  const s = createSession(qs, { random: rng(2) });
  for (const item of s.items) { QuizCore.answer(s, [item.question.id === 'b' ? 1 : 0]); QuizCore.next(s); }
  const r = QuizCore.summarize(s, [{ uid: 'lp', title: 'One' }, { uid: 'lp2', title: 'Two' }, { uid: 'lp3', title: 'Three' }]);
  assert.deepEqual({ c: r.correct, t: r.total, p: r.percent }, { c: 2, t: 3, p: 67 });
  assert.deepEqual(r.byPath.map((p) => [p.title, p.correct, p.total]), [['One', 1, 2], ['Two', 1, 1]]);
});

// --- F06: scope -------------------------------------------------------------
test('selectPool filters by all / path / module / ids', () => {
  const qs = [q('a'), { ...q('b'), learningPath: 'lp2', module: 'm2' }, { ...q('c'), module: 'm3' }];
  const ids = (xs) => xs.map((x) => x.id);
  assert.deepEqual(ids(QuizCore.selectPool(qs, 'all')), ['a', 'b', 'c']);
  assert.deepEqual(ids(QuizCore.selectPool(qs, 'path:lp')), ['a', 'c']);
  assert.deepEqual(ids(QuizCore.selectPool(qs, 'module:m3')), ['c']);
  assert.deepEqual(ids(QuizCore.selectPool(qs, 'ids:c,a')), ['a', 'c']);
  assert.deepEqual(ids(QuizCore.selectPool(qs, 'ids:')), []);
  assert.throws(() => QuizCore.selectPool(qs, 'nope'), /unknown scope/);
});

// --- F07: mistakes ----------------------------------------------------------
test('updateMistakes adds wrong answers once, removes fixed ones, drops unknown ids', () => {
  let m = [];
  m = QuizCore.updateMistakes(m, 'a', false);
  m = QuizCore.updateMistakes(m, 'a', false);
  m = QuizCore.updateMistakes(m, 'b', false);
  assert.deepEqual(m, ['a', 'b']);
  m = QuizCore.updateMistakes(m, 'a', true);
  assert.deepEqual(m, ['b']);
  assert.deepEqual(QuizCore.updateMistakes(['gone', 'b'], 'c', false, ['b', 'c']), ['b', 'c']);
});
