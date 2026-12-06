# Question data

## Schema (`data/questions.json`, also `window.AI200_DATA` in `app/questions.js`)
```jsonc
{
  "exam": "AI-200",
  "course": "AI-200T00",
  "generatedAt": "ISO timestamp",
  "source": "https://github.com/MicrosoftDocs/learn (CC BY 4.0)",
  "learningPaths": [{ "uid": "learn.wwl.…", "title": "…", "url": "…" }],
  "modules": [{ "uid": "learn.wwl.…", "title": "…", "url": "…", "learningPath": "<learningPath uid>" }],
  "questions": [{
    "id": "<module uid>#<1-based index>",      // stable, used as the localStorage key for mistakes
    "module": "<module uid>",
    "learningPath": "<learningPath uid>",
    "text": "question text (light markdown: `code`, **bold**)",
    "choices": [{ "text": "…", "correct": true, "explanation": "…" }],
    "multi": false                               // true when more than one choice is correct
  }]
}
```

## Import pipeline (`npm run import`)
1. Catalog API `?type=courses,learningPaths,modules&uid=…`: course `ai-200t00` -> `study_guide` learning path uids -> module uids (in order).
2. For each module: `<module url>?accept=text/markdown` -> front matter `source_path`
   (e.g. `learn-pr/wwl-data-ai/<module>/index.yml`) and the ordered unit links (`7-knowledge-check`).
   The knowledge-check unit is the catalog unit whose uid ends in `.knowledge-check` or `.module-assessment`;
   its position in `module.units` gives the matching link slug.
3. `https://raw.githubusercontent.com/MicrosoftDocs/learn/main/<folder>/<slug>.yml` -> `quiz.questions`.

If a step fails, the import stops and names the module and URL; it never writes partial data.
