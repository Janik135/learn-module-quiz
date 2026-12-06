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
  slugs in order, which yields the YAML file name for the knowledge-check unit.

## 2026-11-29: Static page that works from file://
- Reason: zero setup to study; works offline. Data ships as `app/questions.js` (a global), since
  browsers block `fetch` and ES module imports on `file://`.
- `data/questions.json` is kept too, as a readable canonical copy for diffs and validation.

## 2026-11-29: Node + node:test + Playwright on the installed Edge
- No Python on this machine; Node 24 is installed. `channel: 'msedge'` avoids downloading browsers.
