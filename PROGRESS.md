# Progress

## Current state
- Features F01-F12 in `feature_list.json` are `passing` (verified by `npm run features`).
- Data: 41 exams, 2,524 questions, imported 2026-11-30 (60 exam courses found; 19 have no public assessments).
- `npm run check`: unit tests, data validation, workflow check and 25 E2E tests green.
- Repo is local only; publishing (GitHub repo + Pages) is pending the user's go-ahead and GitHub login.

## Known issues
- One E2E failure seen once during a full run right after `npm install`; not reproducible (69/69 on 3x repeat).
  Mitigation: E2E timeout 60s, 4 workers. If it recurs, run with `--repeat-each` and look at the trace.
- The CI path (`PW_CHANNEL=chromium` on ubuntu) is only checked statically until the first Actions run.

## Next steps
1. Push to GitHub, enable Pages (source: GitHub Actions), run the workflow once, check the live site.
2. Ideas (add a feature row first, one at a time): timed exam mode, per-module stats across sessions.
