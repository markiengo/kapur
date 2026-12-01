# Architecture and local runtime

Kapur is one local web app. React and TypeScript render the interface through Vite. FastAPI serves deterministic Changes and Knowledge logic and runs Automation's validated, generated Python. SQLite stores review and execution records in the instance data directory; browser storage keeps local UI state, saved questions, and recipes. Versioned synthetic fixtures live in the repository.

| Path | Responsibility |
| --- | --- |
| `web/` | Routes, shared controls, workflow screens, styles, and browser-local state |
| `api/` | HTTP routes, comparison and retrieval logic, approval, persistence, and constrained runner |
| `fixtures/` | Synthetic report, calculation, document, and CSV inputs |
| `scripts/` | Local launcher, health check, control CLI, and verification orchestration |
| `verification/` | Browser journeys, API assertions, and Python runtime failure checks |
| `.agents/skills/verify-kapur/` | Manual verification procedure and feature map |

## Run and inspect

`npm run dev` starts the web server on `127.0.0.1:5173` and API on `127.0.0.1:8000`. `npm run doctor` reports their health, active instance, fixture identities, and data directory. The API exposes OpenAPI documentation at `/docs`. `npm run control -- help` lists isolated browser and debugging actions. `npm run verify:all` runs types, build, Python runtime tests, control checks, and Playwright journeys, saving evidence under `.kapur/verification-evidence/`. These generated artifacts are ignored by Git.

Vite handles frontend changes during development. The local Python API does not automatically reload; restart the owned development services after changing `api/` before drawing conclusions from the live app. The verification commands launch isolated services and do not rely on the manual instance.

## Boundaries

- **Changes:** comparisons are deterministic over fixture facts and report passages. The server records review decisions by finding identity within a review session, so new comparison IDs can carry matching decisions. It never edits the report.
- **Knowledge:** the current synthetic corpus is indexed by explicit document status and revision. The engine extracts supported passages and names unsupported requests. It is not a live LLM or a conversational memory service.
- **Automation:** the UI records only allowlisted table operations. The server validates recipes, binds one-time approval to the exact recipe, generated code, and input fingerprints, and invokes a known Python interpreter without a shell command string. Each run owns its output directory. No user-supplied arbitrary Python is accepted.

The app is a local evaluation demo, not a production deployment or connection to Kapur systems. Authentication, hosting, a live AI provider, and real engineering data remain separate decisions.
