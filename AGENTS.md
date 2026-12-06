# AGENTS.md

Offline practice quiz for Microsoft exam **AI-200** (Azure AI Cloud Developer Associate).
Questions are the module assessments of the AI-200 learning paths, imported from the
public CC BY 4.0 repo `MicrosoftDocs/learn`. The app is a static page: `app/index.html`.

## Hard constraints
- The app must work from `file://` with no server and no network: classic `<script>` tags only, no ES module imports, no fetch.
- Never hand-edit `data/questions.json` or `app/questions.js`; regenerate them with `npm run import`.
- Keep Microsoft Learn attribution (CC BY 4.0) visible in the app.
- WIP=1: one feature `active` at a time in `feature_list.json`. Never set `passing` by hand.

## Commands
- Setup: `npm run setup` (Node >= 20; E2E uses the installed Microsoft Edge)
- Unit tests: `npm test`
- E2E tests: `npm run e2e`
- Full verification: `npm run check`
- Feature gate: `npm run features` (runs each feature's verification, updates states)
- Refresh questions from Microsoft Learn: `npm run import`
- Open the app: `npm start`

## Session routine
Start: read `PROGRESS.md`, then `feature_list.json`; run `npm run check`; pick the first `not_started` feature.
End: `npm run check` and `npm run features` green, no debug code or temp files left, `PROGRESS.md` updated, commit.

## Where to read more
- `docs/ARCHITECTURE.md`: module layout and data flow (read before changing code)
- `docs/DATA.md`: question schema and the import pipeline (read before touching import or data)
- `DECISIONS.md`: why things are the way they are
- `PROGRESS.md`: current state and next steps
