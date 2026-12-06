# Progress

## Current state
- All 8 features in `feature_list.json` are `passing` (verified by `npm run features`).
- Data: 138 questions, 28 modules, 9 learning paths (course AI-200T00), imported 2026-11-29.
- `npm run check`: unit tests, data validation and 17 Edge E2E tests all green.
- Repo is local only (not pushed).

## Known issues
- None open. Microsoft can add, remove or rename modules; `npm run validate` then fails on
  the expected counts and says what to update.

## Next steps (ideas, not committed scope)
1. Add a feature row before starting any of these, one at a time:
   - timed "exam mode" (no feedback until the end)
   - per-module statistics across sessions
   - other exams: parameterize COURSE_UID in `scripts/import.mjs`
2. Re-run `npm run import` before the exam to pick up updated questions.
