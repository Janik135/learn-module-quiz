# Progress

## Current state
- Initialization session complete: tooling, docs, feature list, smoke tests.
- Unit runner (node:test) and E2E runner (Playwright on Edge) both have a passing smoke test.
- `npm run check`: passing (unit + e2e; data validation is added with F02).

## Features
See `feature_list.json` (source of truth). All features are `not_started`.

## Known issues
- None.

## Next steps
1. F01: import parsing helpers in `src/learn.mjs` with fixture-based unit tests.
2. F02: `scripts/import.mjs` + `scripts/validate-data.mjs`; run the import and commit the data.
