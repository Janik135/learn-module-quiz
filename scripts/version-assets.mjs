// Adds ?v=<content hash> to the local script and style links in index.html, so browsers never mix
// cached files from two deploys (GitHub Pages lets them cache for 10 minutes). app.js passes the
// version on to the exam data it loads. pages.yml runs this right before the upload; the result
// is not committed.
//
//   node scripts/version-assets.mjs app
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function addVersion(html, version) {
  return html.replace(/\b(src|href)="((?!https?:|\/\/)[^"?]+\.(?:js|css))(?:\?v=[^"]*)?"/g, `$1="$2?v=${version}"`);
}

/** Versions <dir>/index.html in place and returns the version, a hash of all files in <dir>. */
export function versionAssets(dir) {
  const page = path.join(dir, 'index.html');
  const plain = readFileSync(page, 'utf8').replace(/\?v=[^"]*"/g, '"');
  const hash = createHash('sha256').update(plain);
  const files = readdirSync(dir, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.(js|css)$/.test(f)).sort();
  for (const f of files) hash.update(f).update(readFileSync(path.join(dir, f)));
  const version = hash.digest('hex').slice(0, 10);
  writeFileSync(page, addVersion(plain, version));
  return version;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) {
    console.error('ERROR: no folder given. FIX: node scripts/version-assets.mjs app');
    process.exit(1);
  }
  console.log(`Version ${versionAssets(dir)}`);
}
