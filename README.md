# Learn Module Quiz

**Live: https://janik135.github.io/learn-module-quiz/**

Shuffled practice quizzes for Microsoft certification exams, built from the **module assessment
questions** of each exam's official learning paths on Microsoft Learn.

- 40+ exams (AZ-104, AZ-900, AI-200, SC-900, DP-600, GH-300, …) with thousands of questions
- Shuffled questions and answers, explanations for every choice, link to the source module
- Pick an exam, a learning path or a single module, and how many questions
- Results per learning path; wrong answers are saved so you can practise just your mistakes
- Leave a quiz at any time and continue it later; go back to review earlier answers
- Runs entirely in the browser; data refreshed weekly from Microsoft Learn

> These are the knowledge checks from Microsoft Learn modules, not exam questions.
> They help you review the learning paths; they are not a substitute for the official
> [practice assessments](https://learn.microsoft.com/credentials/certifications/practice-assessments-for-microsoft-certifications).

## Coverage
Only modules whose source is in the public [MicrosoftDocs/learn](https://github.com/MicrosoftDocs/learn)
repo can be included. Dynamics 365, Power Platform and most Microsoft 365 exams are therefore
missing or partial, and some modules have no assessment at all. The app shows the coverage per exam.

## Run locally
```
npm run setup
npm start          # opens app/index.html from disk
npm run serve      # or serve it at http://localhost:8080
```

## Refresh the questions
```
npm run import                   # all exams (a few minutes; Learn rate-limits requests)
npm run import -- AZ-104 AI-200  # selected exams
npm run check                    # unit tests, data validation, E2E tests
```
A GitHub Actions workflow does this weekly and deploys `app/` to GitHub Pages when everything passes.

## Contributing
Read [AGENTS.md](AGENTS.md) first. It lists the constraints and the commands.

| File | What it's for |
|---|---|
| [AGENTS.md](AGENTS.md) | Constraints, commands and the session routine (for people and AI coding agents) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Module layout and data flow; read before changing code |
| [docs/DATA.md](docs/DATA.md) | Data layout, import pipeline, coverage limits, failure policy |
| [DECISIONS.md](DECISIONS.md) | Why things are the way they are |
| [PROGRESS.md](PROGRESS.md) | Current state, known issues and ideas |
| [feature_list.json](feature_list.json) | Every feature with its verification command; `npm run features` runs them |
| [.github/workflows/ci.yml](.github/workflows/ci.yml) | Runs `npm run check` on pull requests; it must pass before merging |
| [.github/workflows/pages.yml](.github/workflows/pages.yml) | Weekly data refresh, checks and GitHub Pages deploy |

## Attribution
Questions and explanations are from [Microsoft Learn](https://learn.microsoft.com/training/)
([MicrosoftDocs/learn](https://github.com/MicrosoftDocs/learn)), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project is not affiliated with
or endorsed by Microsoft. Code: MIT.
