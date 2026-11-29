# Working technology stack

Status: selected for the three-demo local prototype. Updated November 28, 2026.

## Decision

Use a React and TypeScript front end built with Vite, a local FastAPI back end in Python, and SQLite for local review and run history. Use the connected @Browser for hands-on visual and interaction review during development, then add repo-local Playwright journeys for repeatable verification. Keep synthetic fixtures as versioned files in the repository. Run the app on localhost with one documented start command that launches both processes and reports their owned ports.

The initial build was exercised on Windows with Node 24.13.1, npm 11.8.0, and Python 3.14.2. Playwright is installed through the project manifest. @Browser reached the local app and drove the populated Changes screen.

## Why this fits the work

| Need | Choice | Direct debugging path |
| --- | --- | --- |
| Three polished, distinct workflows in one app | React, TypeScript, Vite, CSS with a small shared component set | Browser DevTools, Vite error overlay and hot module replacement, component state inspection |
| Deterministic changes and document retrieval | Pure Python domain functions called by FastAPI endpoints | Direct function-level examples, request/response logs, generated OpenAPI schema and API docs |
| Approved Python replay | FastAPI run endpoint invokes only generated, allowlisted recipe code in an owned subprocess | Inspect recipe, generated script, input fingerprint, stdout/stderr, exit code, output file, and audit record |
| Reload-safe review and run history | Local SQLite database | Query records independently of the UI; isolate with a per-instance data directory |
| Immediate visual and interaction review | Connected @Browser tool | Inspect the live localhost page, interact with controls, check responsive layouts and resulting UI states |
| Repeatable proof from user actions through output | Repo-local Playwright journeys plus API checks | Screenshots and traces with DOM, console, and network history; compare generated CSV bytes with literal expected results |

Vite's official guide describes its development server and hot module replacement. FastAPI exposes generated OpenAPI and interactive API documentation. Playwright's Trace Viewer records action snapshots, screenshots, console, and network requests. These capabilities match the verification-first workflow in [poteto's article](https://threadnavigator.com/thread/2094457600259842065/) and the [create-verification-skill](https://github.com/cursor/plugins/blob/main/pstack/skills/create-verification-skill/SKILL.md) approach. Sources: [Vite guide](https://vite.dev/guide/), [FastAPI first steps](https://fastapi.tiangolo.com/tutorial/first-steps/), [FastAPI testing](https://fastapi.tiangolo.com/tutorial/testing/), [Playwright Trace Viewer](https://playwright.dev/docs/trace-viewer).

## Shape of the repository

```text
web/                 React UI, shared components, three demo screens
api/                 FastAPI routes, domain logic, persistence, recipe runner
fixtures/            Synthetic versioned model, report, document, and CSV inputs
scripts/             One-command launch, doctor, fixture reset, evidence capture
verification/        Browser journeys, API checks, literal expected outputs
.agents/skills/       Project-local verify-kapur skill and feature map
docs/                Product specification, design brief, architecture, research
```

The front end receives typed API data and displays the results of running the workflows. The verification suite stores the expected outcomes independently.

## Verification workflow

Implementation starts with a minimal runnable shell: the shared navigation, placeholder routes for all three demos, a FastAPI health endpoint, and one command that starts the local web and API processes. Immediately after that shell runs, create `.agents/skills/verify-kapur/` and prove its launch, doctor, browser drive, evidence capture, and cleanup instructions. Extend the skill's feature map as the three workflows land. This is an implementation deliverable, not a task deferred until the end.

1. Launch the two servers on owned local ports using a dedicated data directory. Start from the prepared fixtures.
2. Run a doctor command that confirms both servers, the app version, fixture identities, and the active data directory.
3. Inspect each demo in @Browser during development. Once the route and controls settle, drive the same journey with Playwright and capture the action and resulting state, plus source or output evidence.
4. Query the API and SQLite records as independent observations. Compare deterministic output files against expected values.
5. Save screenshots, traces, logs, and exported artifacts outside the disposable runtime directory. Stop only the processes the launcher started.

The project-local verification skill should make these steps repeatable. A clean run after implementation is required before calling a workflow verified.

## AI boundary

No live AI provider is selected. The first build can use an explicitly labeled extractive answer engine if it meets the ten-question retrieval criteria. If live synthesis is chosen, the back end can call a provider with a normal request and return the completed answer with citations. SSE and token streaming are optional interaction enhancements, not a prerequisite for this architecture. Provider errors remain errors; they do not silently turn into canned answers.

The pstack `gpt-6-astra` setting configures coding agents. It is not an application inference endpoint or credential.

## Runner boundary

The task recorder generates Python from a constrained set of table operations. The server validates the recipe and binds approval to recipe, generated-code, and input fingerprints. It invokes a known Python interpreter and generated script with an argument array, a timeout, and an owned working directory. It does not execute user-supplied arbitrary code or use a shell command string. Python's subprocess documentation describes this shell boundary and timeout behavior. [Python subprocess documentation](https://docs.python.org/3/library/subprocess.html).

## Options considered

| Option | Reason for decision |
| --- | --- |
| Next.js alone | A single JavaScript server is attractive, but the required Python replay becomes a separate execution concern anyway. React/Vite plus FastAPI makes that boundary explicit and keeps local debugging simple. |
| Streamlit or similar Python-first UI | Fast to sketch data flows, but the reference-driven navigation, split source inspectors, button states, and visual polish would have less direct control. |
| Electron desktop shell | Adds packaging and process complexity without a desktop-only requirement. The user selected a local web app. |

## Questions deferred

The application AI provider, whether live synthesis is worth its cost for this showcase, and eventual production hosting remain open. They do not block the UI shell, deterministic Changes workflow, or constrained Automation workflow. No production permission or Kapur integration is implied by this stack choice.
