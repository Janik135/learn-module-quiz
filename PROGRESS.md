# Progress

## Current state
- Live at https://janik135.github.io/learn-module-quiz/, deployed by `.github/workflows/pages.yml`.
- All features in `feature_list.json` are `passing` (`npm run features`).
- The question data is refreshed weekly by `.github/workflows/pages.yml`; current counts are in
  `data/exams/index.json`. Exams without public module assessments are left out (see `docs/DATA.md`).

## Known issues
- GitHub warns that the v4 actions run on Node 20, which is deprecated; bump them when newer major versions are out.
- One E2E failure was seen once in a full run and could not be reproduced. If it recurs, run
  `npx playwright test --repeat-each=3` and look at the trace.

## Ideas
Add a feature row to `feature_list.json` first, one at a time:
- Timed exam mode
- Per-module statistics across sessions
- Export and import of saved mistakes, to move them between devices
