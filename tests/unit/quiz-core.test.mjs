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
