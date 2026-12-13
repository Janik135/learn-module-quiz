# Decisions

## 2026-11-29: Source questions from MicrosoftDocs/learn YAML, not the Learn web pages
- Reason: the rendered knowledge-check pages do not contain the correct answers (Learn grades
  them server-side). The unit YAML in the public repo `MicrosoftDocs/learn` has `isCorrect`
  and an explanation for every choice. The repo is licensed CC BY 4.0, so we can reuse it with attribution.
- Rejected: scraping the HTML (no answers), the GitHub contents API (60 requests/hour unauthenticated).

## 2026-11-29: Discover modules via the Learn catalog API
- `https://learn.microsoft.com/api/catalog/` maps course `ai-200t00` -> `study_guide` learning paths
  -> modules -> units. The exam/certification entries have an empty `study_guide`, so the course is the anchor.
- The module's `?accept=text/markdown` page gives `source_path` (the repo folder) and the unit
  slugs in order, which yields the YAML file name for the knowledge-check unit. Superseded on 2026-12-07, see below.

## 2026-11-29: Static page that works from file://
- Reason: zero setup to study; works offline. Data ships as `app/questions.js` (a global), since
  browsers block `fetch` and ES module imports on `file://`.
- `data/questions.json` is kept too, as a readable canonical copy for diffs and validation.

## 2026-11-29: Node + node:test + Playwright on the installed Edge
- No Python on this machine; Node 24 is installed. `channel: 'msedge'` avoids downloading browsers.

## 2026-11-30: All exam-prep courses, pre-downloaded snapshot refreshed weekly
- Scope: catalog courses numbered like `AZ-104T00` (60 courses); exams with zero usable questions are dropped (41 remain).
- Not fetched live in the browser: module pages send no CORS header (needed to find the
  assessment file), and Learn rate-limits (HTTP 429 seen during a single import). A weekly GitHub
  Actions import + `npm run check` + Pages deploy keeps data fresh; a failed run keeps the last good site.
- Per-exam files loaded on demand keep the first page small (~10 KB manifest; exams 5-210 KB).

## 2026-11-30: Import failure policy
- 404 / no assessment unit = permanent -> `skipped` list. 429 / 5xx / network = temporary -> exam not
  written (exit 2). An exam losing >25% of its questions keeps the previous data. Reason: a throttled
  run once silently dropped GH-*, DP-900, DP-800 and AZ-140 to zero.

## 2026-11-30: Name and branding
- "Learn Module Quiz", no Microsoft logos, explicit "not affiliated" note (trademark caution).
  Content reuse is covered by CC BY 4.0 with attribution.

## 2026-11-30: CI browser
- Local E2E uses the installed Edge; CI sets `PW_CHANNEL=chromium` and installs Playwright's Chromium.

## 2026-12-07: Read the module's HTML page instead of its markdown
- Learn dropped `source_path` from the `?accept=text/markdown` front matter (seen 2026-12-07; every
  module failed in the first CI import, and the size guard kept the previous data). The HTML page still
  has `<meta name="source_path">` and the unit links, so one request per module is still enough.

## 2026-12-07: Pull request checks in a separate, read-only workflow
- `ci.yml` runs `npm run check` on pull requests with `contents: read`; `pages.yml` keeps the write
  permissions for the data commit and the deploy, so code from other people's pull requests never runs with them.
- A ruleset on `main` requires the `test` check and blocks deletion and force pushes. Repo admins and
  deploy keys may bypass it. GitHub does not allow the Actions app as a bypass actor on personal repos, so
  `pages.yml` pushes the weekly data commit with a write deploy key (secret `DEPLOY_KEY`) and `[skip ci]`.
  Pull requests from forks get no secrets, so the key is only available to runs on `main`.

## 2026-12-09: Dependabot, monthly and grouped
- `.github/dependabot.yml` opens one PR per month for GitHub Actions and one for npm. Each runs `ci.yml`,
  so the E2E tests check every update; merge by hand once `test` is green. No auto-merge: one or two
  PRs a month don't justify a workflow with write access.
- Security alerts and security update PRs are enabled in the repo settings, so known vulnerabilities do
  not wait for the monthly run.

## 2026-12-13: Continue an unfinished quiz, review answers read-only
- One unfinished quiz per exam in `localStorage`, like the mistakes. It is written with each answer, so
  opening a new quiz by accident does not lose the saved one.
- Question ids are positions (`<module uid>#n`), and the weekly refresh can shift them. Each saved question
  carries a fingerprint of its text, choices and correct answers. A moved question is found again; an edited
  or removed one is dropped, answered or not, and the start page says how many.
- Practicing mistakes is not saved and does not touch the unfinished quiz: correct answers leave the
  mistakes list, so the list already holds what is left to do.
- "Back" is read-only: the explanations already show the correct answer, so changing an answer would make
  the score meaningless.
- Deleting saved data asks in the app's own `<dialog>`, with the focus on "keep". The browser's `confirm()`
  always opens at the top of the window and only offers "OK" and "Cancel".

## 2026-12-13: Version the file links on deploy
- GitHub Pages lets browsers cache files for 10 minutes, so after a deploy a browser could combine a new
  `app.js` with an old `quiz-core.js`. All links now carry one `?v=<content hash>`.
- A content hash instead of the commit ID: the weekly run deploys data it has only just committed, so
  its commit ID is the one of the previous deploy.
