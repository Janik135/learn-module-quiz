// Feature gate: runs every feature's verification command and records the
// result in feature_list.json. This script, not the agent, sets 'passing'.
//
//   npm run features          verify all features that are not 'not_started'
//   npm run features -- F03   verify one feature (any state)
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const FILE = 'feature_list.json';
const list = JSON.parse(readFileSync(FILE, 'utf8'));
const only = process.argv[2];

const active = list.features.filter((f) => f.state === 'active');
if (active.length > 1) {
  console.error(`ERROR: ${active.length} features are active (${active.map((f) => f.id).join(', ')}).`);
  console.error('FIX: WIP=1. Set all but one back to not_started in feature_list.json.');
  process.exit(1);
}

let commit = 'uncommitted';
try { commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* no commits yet */ }

let failed = 0;
for (const f of list.features) {
  if (only ? f.id !== only : f.state === 'not_started') continue;
  process.stdout.write(`${f.id} ... `);
  try {
    execSync(f.verification, { stdio: 'pipe' });
    if (f.state !== 'passing') console.log('PASS (now passing)');
    else console.log('PASS');
    f.state = 'passing';
    f.evidence = `\`${f.verification}\` exited 0 on ${new Date().toISOString()} (base commit ${commit})`;
  } catch (e) {
    failed++;
    const out = `${e.stdout ?? ''}${e.stderr ?? ''}`.trim().split('\n').slice(-15).join('\n');
    console.log('FAIL');
    console.log(out);
    if (f.state === 'passing') {
      console.log(`REGRESSION: ${f.id} was passing. Fix the regression before starting new work.`);
    } else {
      f.state = 'active';
    }
  }
}

writeFileSync(FILE, JSON.stringify(list, null, 2) + '\n');
const counts = list.features.reduce((m, f) => ((m[f.state] = (m[f.state] ?? 0) + 1), m), {});
console.log('\nstate:', JSON.stringify(counts));
process.exit(failed ? 1 : 0);
