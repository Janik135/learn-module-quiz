// Validates the imported question data. Every failure says how to fix it.
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const EXPECTED_LEARNING_PATHS = 9;
const EXPECTED_MODULES = 28;
const errors = [];
const fail = (msg) => errors.push(msg);

if (!existsSync('data/questions.json') || !existsSync('app/questions.js')) {
  console.error('ERROR: data/questions.json or app/questions.js missing.\nFIX: run `npm run import`.');
  process.exit(1);
}

const data = JSON.parse(readFileSync('data/questions.json', 'utf8'));
const sandbox = { window: {} };
vm.runInNewContext(readFileSync('app/questions.js', 'utf8'), sandbox);
if (JSON.stringify(sandbox.window.AI200_DATA) !== JSON.stringify(data)) {
  fail('app/questions.js differs from data/questions.json. FIX: run `npm run import` (never hand-edit either file).');
}

if (data.learningPaths.length !== EXPECTED_LEARNING_PATHS) {
  fail(`expected ${EXPECTED_LEARNING_PATHS} learning paths, got ${data.learningPaths.length}. FIX: if Microsoft changed the course, update EXPECTED_* here and note it in DECISIONS.md.`);
}
if (data.modules.length !== EXPECTED_MODULES) {
  fail(`expected ${EXPECTED_MODULES} modules, got ${data.modules.length}. FIX: same as above.`);
}

const lpIds = new Set(data.learningPaths.map((l) => l.uid));
const modIds = new Set(data.modules.map((m) => m.uid));
const seen = new Set();
for (const m of data.modules) {
  if (!lpIds.has(m.learningPath)) fail(`module ${m.uid} references unknown learning path ${m.learningPath}`);
  if (!data.questions.some((q) => q.module === m.uid)) fail(`module ${m.uid} has no questions. FIX: check its knowledge-check YAML (${m.sourceUrl}).`);
}
for (const q of data.questions) {
  if (seen.has(q.id)) fail(`duplicate question id ${q.id}`);
  seen.add(q.id);
  if (!modIds.has(q.module)) fail(`${q.id}: unknown module`);
  if (!q.text) fail(`${q.id}: empty question text`);
  if (q.choices.length < 2) fail(`${q.id}: fewer than 2 choices`);
  if (!q.choices.some((c) => c.correct)) fail(`${q.id}: no correct choice`);
  if (q.choices.some((c) => !c.text)) fail(`${q.id}: a choice has empty text`);
  if (q.multi !== (q.choices.filter((c) => c.correct).length > 1)) fail(`${q.id}: multi flag inconsistent`);
}

if (errors.length) {
  console.error(errors.map((e) => `ERROR: ${e}`).join('\n'));
  process.exit(1);
}
console.log(`OK: ${data.questions.length} questions, ${data.modules.length} modules, ${data.learningPaths.length} learning paths.`);
