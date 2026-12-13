# Architecture

```
Learn catalog API ──────────┐
module HTML pages ──────────┼─► scripts/import.mjs ─► data/exams/<EXAM>.json + index.json  (canonical)
raw YAML MicrosoftDocs/learn┘                      └► app/data/<EXAM>.js + index.js         (browser)

app/index.html
  ├─ app/data/index.js    manifest: window.LEARN_QUIZ_EXAMS
  ├─ app/quiz-core.js     pure logic (no DOM)
  ├─ app/app.js           DOM + localStorage; injects <script src="data/<EXAM>.js"> on demand
  └─ app/data/<EXAM>.js   window.LEARN_QUIZ_DATA[EXAM]
```

## Layers (dependencies point one way)
1. `src/learn.mjs`: pure parsing helpers for the import (catalog, module page, YAML, exam selection). No I/O.
2. `scripts/import.mjs`: network + file writes; uses `src/learn.mjs`.
3. `app/quiz-core.js`: pure quiz logic (seeded shuffle, sessions, save and restore, grading, scoring, scopes, mistakes).
   UMD-style: global `QuizCore` in the browser, `require()`-able in Node for unit tests.
4. `app/app.js`: the only file that touches the DOM or `localStorage`.

## Browser state (localStorage)
- `learn-quiz.exam`: last selected exam.
- `learn-quiz.mistakes.<EXAM>`: question ids answered wrong, per exam.
- `learn-quiz.session.<EXAM>`: the unfinished quiz, per exam: question ids, fingerprints, choice order and answers.
  Written after every answer, removed on the results screen or by "Discard quiz". Not used when practicing mistakes.
- `ai200-quiz.mistakes.v1`: legacy single-exam key, migrated to `learn-quiz.mistakes.AI-200` once.

## Deployed file links
`pages.yml` runs `scripts/version-assets.mjs` before the upload: local links in `index.html` get `?v=<content hash>`,
and `app.js` uses the same version for the exam data. The repo and local runs have no version.

## URL parameters
`?exam=AZ-104` preselects an exam · `?count=N` default question count · `?seed=N` deterministic order (tests).

## Tests
- `tests/unit/*.test.mjs`: Node's built-in runner; pure functions only, fixtures in `tests/fixtures/`.
- `tests/e2e/*.spec.mjs`: Playwright in Edge against `file://…/app/index.html` (and HTTP for F11).
  Single-exam specs use AI-200 via `tests/e2e/helpers.mjs`. Elements are located via `data-testid`.
