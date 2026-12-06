# AGENTS.md

**Learn Module Quiz**: shuffled practice quizzes for Microsoft certification exams. Questions are
the module assessments of each exam-prep course's learning paths, imported from the public
CC BY 4.0 repo `MicrosoftDocs/learn`. The app is a static page: `app/index.html`.

## Hard constraints
- The app must work from `file://` and over HTTP with no server logic: classic `<script>` tags only,
  no ES module imports, no fetch. Exam data loads on demand via `<script src="data/<EXAM>.js">`.
- Never hand-edit `data/exams/*` or `app/data/*`; regenerate with `npm run import`.
- Keep Microsoft Learn attribution (CC BY 4.0) visible in the app. No Microsoft logos; not an official product.
- WIP=1: one feature `active` in `feature_list.json`. Never set `passing` by hand.

## Commands
- Setup: `npm run setup` (Node >= 20; E2E uses the installed Microsoft Edge)
- Unit tests: `npm test` · E2E tests: `npm run e2e` · Data check: `npm run validate`
- Full verification: `npm run check`
- Feature gate: `npm run features` (runs each feature's verification, updates states)
- Refresh questions: `npm run import` (all exams, a few minutes) or `npm run import -- AZ-104 AI-200`
- Open the app: `npm start`

## Session routine
Start: read `PROGRESS.md`, then `feature_list.json`; run `npm run check`; pick the first `not_started` feature.
End: `npm run check` and `npm run features` green, no debug code or temp files left, `PROGRESS.md` updated, commit.

## Where to read more
- `docs/ARCHITECTURE.md`: module layout and data flow (read before changing code)
- `docs/DATA.md`: data layout, import pipeline, coverage limits, failure policy (read before touching import or data)
- `DECISIONS.md`: why things are the way they are
- `PROGRESS.md`: current state, known issues and ideas
