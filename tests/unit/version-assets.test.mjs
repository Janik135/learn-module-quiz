// F15: the deployed page links its files with a version derived from their content.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { addVersion, versionAssets } from '../../scripts/version-assets.mjs';

test('addVersion versions local scripts and styles, not external links', () => {
  const html = '<link href="styles.css"><script src="data/index.js"></script><a href="https://x.com/a.js">x</a>';
  assert.equal(addVersion(html, 'abc'),
    '<link href="styles.css?v=abc"><script src="data/index.js?v=abc"></script><a href="https://x.com/a.js">x</a>');
});

test('addVersion replaces an existing version', () => {
  assert.equal(addVersion('<script src="app.js?v=old"></script>', 'new'), '<script src="app.js?v=new"></script>');
});

test('the version is stable for the same content and changes when a data file changes', (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'lmq-'));
  t.after(() => rmSync(dir, { recursive: true }));
  for (const f of ['index.html', 'app.js', 'quiz-core.js', 'styles.css', 'data/SC-900.js']) cpSync(`app/${f}`, `${dir}/${f}`);
  const first = versionAssets(dir);
  assert.equal(versionAssets(dir), first);
  assert.match(readFileSync(`${dir}/index.html`, 'utf8'), new RegExp(`src="app\\.js\\?v=${first}"`));
  writeFileSync(`${dir}/data/SC-900.js`, '// changed');
  assert.notEqual(versionAssets(dir), first);
});
