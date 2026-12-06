// Validates the imported exam data (layout: docs/DATA.md). Every failure says how to fix it.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const JSON_DIR = 'data/exams';
const JS_DIR = 'app/data';
const errors = [];
const fail = (msg) => errors.push(msg);
const REGEN = 'FIX: run `npm run import` (never hand-edit generated data).';

function runScript(file) {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(file, 'utf8'), sandbox);
  return sandbox.window;
}

if (!existsSync(`${JSON_DIR}/index.json`) || !existsSync(`${JS_DIR}/index.js`)) {
  console.error(`ERROR: exam manifest missing.\n${REGEN}`);
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(`${JSON_DIR}/index.json`, 'utf8'));
if (JSON.stringify(runScript(`${JS_DIR}/index.js`).LEARN_QUIZ_EXAMS) !== JSON.stringify(manifest)) {
  fail(`${JS_DIR}/index.js differs from ${JSON_DIR}/index.json. ${REGEN}`);
}
if (manifest.length === 0) fail(`manifest lists no exams. ${REGEN}`);

const onDisk = readdirSync(JSON_DIR).filter((f) => f.endsWith('.json') && f !== 'index.json').map((f) => f.slice(0, -5)).sort();
const listed = manifest.map((e) => e.exam).sort();
if (onDisk.join() !== listed.join()) fail(`manifest (${listed.length}) and exam files (${onDisk.length}) disagree. ${REGEN}`);

let total = 0;
for (const entry of manifest) {
  const code = entry.exam;
  const file = `${JSON_DIR}/${code}.json`;
  if (!existsSync(file) || !existsSync(`${JS_DIR}/${code}.js`)) { fail(`${code}: data file missing. ${REGEN}`); continue; }
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const js = runScript(`${JS_DIR}/${code}.js`).LEARN_QUIZ_DATA?.[code];
  if (JSON.stringify(js) !== JSON.stringify(data)) fail(`${code}: ${JS_DIR}/${code}.js differs from ${file}. ${REGEN}`);
  if (entry.questions !== data.questions.length) fail(`${code}: manifest says ${entry.questions} questions, file has ${data.questions.length}. ${REGEN}`);
  if (!/^[A-Z]{2}-\d{3}$/.test(code)) fail(`${code}: not an exam code like AZ-104`);
  if (!data.questions.length) fail(`${code}: no questions. FIX: the import should never write an empty exam; check scripts/import.mjs.`);
  total += data.questions.length;

  const lpIds = new Set(data.learningPaths.map((l) => l.uid));
  const modIds = new Set(data.modules.map((m) => m.uid));
  const seen = new Set();
  for (const m of data.modules) {
    if (!lpIds.has(m.learningPath)) fail(`${code}: module ${m.uid} references unknown learning path ${m.learningPath}`);
    if (!/^https:\/\/learn\.microsoft\.com\//.test(m.unitUrl ?? '')) fail(`${code}: module ${m.uid} has no Learn unit URL`);
  }
  for (const q of data.questions) {
    if (seen.has(q.id)) fail(`${code}: duplicate question id ${q.id}`);
    seen.add(q.id);
    if (!modIds.has(q.module)) fail(`${code} ${q.id}: unknown module`);
    if (!lpIds.has(q.learningPath)) fail(`${code} ${q.id}: unknown learning path`);
    if (!q.text) fail(`${code} ${q.id}: empty question text`);
    if (q.choices.length < 2) fail(`${code} ${q.id}: fewer than 2 choices`);
    if (!q.choices.some((c) => c.correct)) fail(`${code} ${q.id}: no correct choice`);
    if (q.choices.some((c) => !c.text)) fail(`${code} ${q.id}: a choice has empty text`);
    if (q.multi !== (q.choices.filter((c) => c.correct).length > 1)) fail(`${code} ${q.id}: multi flag inconsistent`);
  }
}

if (errors.length) {
  console.error(errors.slice(0, 50).map((e) => `ERROR: ${e}`).join('\n'));
  if (errors.length > 50) console.error(`... and ${errors.length - 50} more`);
  process.exit(1);
}
console.log(`OK: ${manifest.length} exams, ${total} questions.`);
