# Architecture

```
Microsoft Learn catalog API ──► scripts/import.mjs ──► data/questions.json  (canonical, reviewed in diffs)
module markdown pages                │                └► app/questions.js   (same data as window.AI200_DATA)
raw YAML in MicrosoftDocs/learn ─────┘
                                                  app/index.html
                                                    ├─ app/questions.js   data
                                                    ├─ app/quiz-core.js   pure logic (no DOM)
                                                    └─ app/app.js         DOM rendering + localStorage
```

## Layers (dependencies point one way)
1. `src/learn.mjs`: pure parsing helpers for the import (catalog, markdown, YAML). No network.
2. `scripts/import.mjs`: network + file writes; uses `src/learn.mjs`.
3. `app/quiz-core.js`: pure quiz logic (seeded shuffle, sessions, scoring, mistake list ops).
   UMD-style: a global `QuizCore` in the browser, `require()`-able in Node for unit tests.
4. `app/app.js`: the only file that touches the DOM or `localStorage`. Uses `QuizCore` and `AI200_DATA`.

`app/quiz-core.js` must not touch the DOM; `src/` must not do network or file I/O.

## Tests
- `tests/unit/*.test.mjs`: Node's built-in runner; pure functions only, fixtures in `tests/fixtures/`.
- `tests/e2e/*.spec.mjs`: Playwright in Edge against `file://…/app/index.html`.
  Use `?seed=N` for a deterministic order. Elements are located via `data-testid`.
