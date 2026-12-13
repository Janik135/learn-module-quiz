// Static checks for .github/workflows/pages.yml (F12). Every failure says how to fix it.
import { readFileSync } from 'node:fs';
import { load as loadYaml } from 'js-yaml';

const FILE = '.github/workflows/pages.yml';
const errors = [];
const fail = (msg) => errors.push(msg);

let wf;
try {
  wf = loadYaml(readFileSync(FILE, 'utf8'));
} catch (e) {
  console.error(`ERROR: cannot parse ${FILE}: ${e.message}`);
  process.exit(1);
}

const on = wf.on ?? wf[true]; // YAML 1.1 parses a bare `on` key as boolean true
if (!on?.schedule?.some((s) => /\S+ \S+ \S+ \S+ \S+/.test(s.cron))) fail('no weekly schedule. FIX: add on.schedule with a cron entry.');
if (!on || !('workflow_dispatch' in on)) fail('no manual trigger. FIX: add on.workflow_dispatch.');

const perms = wf.permissions ?? {};
for (const [k, v] of [['pages', 'write'], ['id-token', 'write'], ['contents', 'write']]) {
  if (perms[k] !== v) fail(`permissions.${k} must be '${v}' (Pages deploy / data commit-back).`);
}

const steps = wf.jobs?.build?.steps ?? [];
const idx = (pred) => steps.findIndex(pred);
const runs = (s, cmd) => typeof s.run === 'string' && s.run.includes(cmd);
const importAt = idx((s) => runs(s, 'npm run import'));
const checkAt = idx((s) => runs(s, 'npm run check'));
const commitAt = idx((s) => runs(s, 'git push'));
const uploadAt = idx((s) => String(s.uses ?? '').startsWith('actions/upload-pages-artifact'));

if (importAt < 0) fail('build job never runs `npm run import`. FIX: add the refresh step.');
else if (!/push/.test(steps[importAt].if ?? '')) fail('import must be skipped on push events. FIX: add `if: github.event_name != \'push\'`.');
if (checkAt < 0) fail('build job never runs `npm run check`. FIX: add a verify step before the upload.');
if (checkAt >= 0 && importAt >= 0 && checkAt < importAt) fail('`npm run check` must run after the import.');
if (commitAt >= 0 && commitAt < checkAt) fail('data is pushed before it is verified. FIX: move the commit step after `npm run check`.');
const checkout = steps.find((s) => String(s.uses ?? '').startsWith('actions/checkout'));
if (!/secrets\.DEPLOY_KEY/.test(checkout?.with?.['ssh-key'] ?? '')) {
  fail('checkout must use the deploy key, or the main ruleset rejects the data commit. FIX: add `with: ssh-key: ${{ secrets.DEPLOY_KEY }}` to actions/checkout.');
}
if (commitAt >= 0 && !/git commit -m "[^"]*\[skip ci\]/.test(steps[commitAt].run)) {
  fail('the data commit would start a second deploy run. FIX: add [skip ci] to its commit message.');
}
const versionAt = idx((s) => runs(s, 'scripts/version-assets.mjs app'));
if (versionAt < commitAt || versionAt > uploadAt) {
  fail('the file links are not versioned for the deploy. FIX: run `node scripts/version-assets.mjs app` after the data commit and before the upload.');
}
if (uploadAt < 0) fail('no actions/upload-pages-artifact step.');
else {
  if (uploadAt < checkAt) fail('the site is uploaded before `npm run check`. FIX: upload after the verify step.');
  if (steps[uploadAt].with?.path !== 'app') fail('upload-pages-artifact must publish `app`.');
}
if (wf.jobs?.build?.env?.PW_CHANNEL !== 'chromium') fail('CI has no Edge: set jobs.build.env.PW_CHANNEL to chromium.');
if (!steps.some((s) => runs(s, 'playwright install') && s.run.includes('chromium'))) fail('install the Playwright chromium browser in CI.');

const deploy = wf.jobs?.deploy;
if (!deploy) fail('no deploy job.');
else {
  if (deploy.needs !== 'build' && !(Array.isArray(deploy.needs) && deploy.needs.includes('build'))) fail('deploy must need build, so a failed check blocks deployment.');
  if (!(deploy.steps ?? []).some((s) => String(s.uses ?? '').startsWith('actions/deploy-pages'))) fail('deploy job must use actions/deploy-pages.');
}

// ci.yml: pull requests run the same verification, read-only. The job name `test` is the
// required status check in the main branch ruleset, so renaming it blocks every pull request.
const CI_FILE = '.github/workflows/ci.yml';
const ciErrors = [];
let ci;
try {
  ci = loadYaml(readFileSync(CI_FILE, 'utf8'));
} catch (e) {
  ciErrors.push(`cannot read or parse: ${e.message}. FIX: restore ${CI_FILE}.`);
}
if (ci) {
  const ciOn = ci.on ?? ci[true];
  if (!ciOn || !('pull_request' in ciOn)) ciErrors.push('no pull_request trigger. FIX: add on.pull_request.');
  const ciPerms = ci.permissions ?? {};
  if (ciPerms.contents !== 'read' || Object.values(ciPerms).some((v) => v === 'write')) {
    ciErrors.push('pull request code must run read-only. FIX: set permissions to `contents: read` only.');
  }
  const job = ci.jobs?.test;
  if (!job) ciErrors.push('no `test` job. FIX: name the job `test`; the branch ruleset requires that check.');
  else {
    const ciSteps = job.steps ?? [];
    if (!ciSteps.some((s) => runs(s, 'npm run check'))) ciErrors.push('the `test` job must run `npm run check`.');
    if (job.env?.PW_CHANNEL !== 'chromium') ciErrors.push('set jobs.test.env.PW_CHANNEL to chromium (CI has no Edge).');
    if (!ciSteps.some((s) => runs(s, 'playwright install') && s.run.includes('chromium'))) ciErrors.push('install the Playwright chromium browser.');
    if (ciSteps.some((s) => /upload-pages-artifact|deploy-pages/.test(String(s.uses ?? '')) || runs(s, 'git push'))) {
      ciErrors.push('CI must not deploy or push. FIX: remove the deploy/push step; pages.yml does that.');
    }
  }
}

const all = [...errors.map((e) => `${FILE}: ${e}`), ...ciErrors.map((e) => `${CI_FILE}: ${e}`)];
if (all.length) {
  console.error(all.map((e) => `ERROR: ${e}`).join('\n'));
  process.exit(1);
}
console.log(`OK: ${FILE}, ${CI_FILE}`);
