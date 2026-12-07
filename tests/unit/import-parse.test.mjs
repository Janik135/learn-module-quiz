// F01: pure parsing helpers of the import pipeline, against real captured fixtures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  studyGuideLearningPathUids, parseLearningPath, parseModule, knowledgeCheckUnitIndex,
  parseModulePage, knowledgeCheckYamlUrl, parseKnowledgeCheckYaml, cleanUrl,
} from '../../src/learn.mjs';

const fx = (name) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8');
const json = (name) => JSON.parse(fx(name));

test('course study guide yields the 9 AI-200 learning path uids in order', () => {
  const uids = studyGuideLearningPathUids(json('catalog-course.json'), 'course.ai-200t00');
  assert.equal(uids.length, 9);
  assert.equal(uids[0], 'learn.wwl.implement-container-app-hosting-azure');
  assert.ok(uids.includes('learn.wwl.manage-app-secrets-configuration'));
});

test('unknown course uid fails with an actionable message', () => {
  assert.throws(() => studyGuideLearningPathUids(json('catalog-course.json'), 'course.nope'), /course\.nope.*not found/i);
});

test('learning path exposes title, clean url and module uids', () => {
  const lp = parseLearningPath(json('catalog-learningpath.json'), 'learn.wwl.manage-app-secrets-configuration');
  assert.match(lp.title, /secrets and configuration/i);
  assert.ok(!lp.url.includes('?'));
  assert.deepEqual(lp.modules, ['learn.wwl.manage-app-secrets-key-vault', 'learn.wwl.manage-app-settings-app-config']);
});

test('module exposes title, clean url and units', () => {
  const m = parseModule(json('catalog-module.json'), 'learn.wwl.manage-app-secrets-key-vault');
  assert.equal(m.url, 'https://learn.microsoft.com/en-us/training/modules/manage-app-secrets-key-vault/');
  assert.equal(m.units.length, 8);
});

test('knowledge-check unit is found by uid suffix', () => {
  assert.equal(knowledgeCheckUnitIndex(['a.intro', 'a.x', 'a.knowledge-check', 'a.summary']), 2);
  assert.equal(knowledgeCheckUnitIndex(['a.intro', 'a.module-assessment', 'a.summary']), 1);
  assert.equal(knowledgeCheckUnitIndex(['a.intro', 'a.summary']), -1);
});

test('module HTML page yields the repo folder and ordered unit slugs', () => {
  const page = parseModulePage(fx('module-page.html'));
  assert.equal(page.sourceDir, 'learn-pr/wwl-data-ai/manage-app-secrets-key-vault');
  assert.equal(page.unitSlugs.length, 8);
  assert.equal(page.unitSlugs[6], '7-knowledge-check');
});

test('module page without a source_path meta tag fails with a fix hint', () => {
  assert.throws(() => parseModulePage('<html><a href="1-intro">x</a></html>'), /source_path.*FIX/s);
});

test('unit slugs are deduplicated and keep their order', () => {
  const html = '<meta name="source_path" content="learn-pr/x/m/index.yml" />'
    + '<a href="1-intro">a</a><a href="2-check">b</a><a href="1-intro">c</a><a href="/other/3-no">d</a>';
  assert.deepEqual(parseModulePage(html), { sourceDir: 'learn-pr/x/m', unitSlugs: ['1-intro', '2-check'] });
});

test('yaml url points at raw MicrosoftDocs/learn main', () => {
  assert.equal(
    knowledgeCheckYamlUrl('learn-pr/wwl-data-ai/m', '7-knowledge-check'),
    'https://raw.githubusercontent.com/MicrosoftDocs/learn/main/learn-pr/wwl-data-ai/m/7-knowledge-check.yml',
  );
});

test('knowledge-check yaml parses into questions with correct flags and explanations', () => {
  const qs = parseKnowledgeCheckYaml(fx('knowledge-check.yml'), { module: 'mod', learningPath: 'lp' });
  assert.equal(qs.length, 5);
  const q = qs[0];
  assert.equal(q.id, 'mod#1');
  assert.equal(q.module, 'mod');
  assert.equal(q.learningPath, 'lp');
  assert.match(q.text, /Key Vault/);
  assert.equal(q.choices.length, 3);
  assert.deepEqual(q.choices.map((c) => c.correct), [true, false, false]);
  assert.equal(q.choices[0].text, 'Key Vault Secrets User');
  assert.match(q.choices[0].explanation, /read-only/);
  assert.equal(q.multi, false);
  for (const x of qs) assert.ok(x.choices.some((c) => c.correct), `${x.id} has a correct choice`);
});

test('yaml without a quiz fails with an actionable message', () => {
  assert.throws(() => parseKnowledgeCheckYaml('uid: x\ntitle: y\n', { module: 'm', learningPath: 'l' }), /no quiz\.questions/i);
});

test('cleanUrl strips tracking query strings', () => {
  assert.equal(cleanUrl('https://x/y/?WT.mc_id=api_CatalogApi'), 'https://x/y/');
});
