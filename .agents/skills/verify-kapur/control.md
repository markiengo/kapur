# Interactive control CLI

The utility owns one persistent Playwright browser and one isolated local app instance. Commands interact through the actual UI; workflow responses come from the requests that UI sends. JSON results have `ok` and `result`; failures return `ok: false`, an error, evidence paths, and exit code 1. Do not treat a successful click as proof of the expected result. Inspect the returned response or snapshot.

Install the dependencies listed in SKILL.md first. From the repository root, start this in a separate terminal:

```powershell
npm run control -- start
```

Add `--headed` to display the controlled browser. The process stays in its terminal until stopped. Issue commands from a second terminal. Use `node scripts/control.mjs` instead of `npm run control --` when a caller needs stdout to contain only JSON.

```powershell
npm run control -- doctor
npm run control -- compare baseline
npm run control -- compare corrected
npm run control -- review-handoff
npm run control -- ask "Can the preparer alone complete the document review?"
npm run control -- click button "Open citation 1: Review completion"
npm run control -- snapshot
npm run control -- screenshot
npm run control -- press Escape
npm run control -- download button "Download answer"
```

For automation, preparation deliberately stops before approval. Inspect the returned Python, then approve and execute the selected synthetic input. These are application-level demo approvals, not a request for additional operator permission.

```powershell
npm run control -- automation B
npm run control -- automation-save "Ten-year runoff summary"
npm run control -- automation-load "Ten-year runoff summary"
npm run control -- automation-approve
npm run control -- automation-run
npm run control -- download link "Summary CSV"
npm run control -- download button "Run receipt"
npm run control -- evidence
npm run control -- stop
```

`automation-run` fails if the displayed run has not been approved. Changing the input or recipe invalidates its approval; repeated execution requires another approval. `automation A` and `automation B` reset that demo and record the standard four-step recipe.

`automation-save` saves a new named recipe through the UI. It does not silently overwrite an existing name; use the explicit product update action when that is intended. `automation-load` selects the saved name and opens its review stage without approval. `review-handoff` downloads the current comparison's readable Markdown summary. These commands operate on the displayed workflow, so compare or record first.

## Navigation and debugging

- `open overview|changes|knowledge|automation` navigates the same browser tab.
- `reset changes|knowledge|automation` uses the product's reset button. It does not delete the server's audit history.
- `new-session` saves evidence and replaces the browser context with empty local/session storage. Server history remains until the control process stops.
- `click <role> "exact accessible name"`, `fill "label" "value"`, `select "combobox name" value`, and `press "key"` support individual actions. Ambiguous controls fail instead of choosing the first match.
- `download <role> "exact accessible name"` saves the resulting download and returns its absolute path.
- `viewport 390 844` changes the current browser viewport; restore desktop with `viewport 1440 900`. `screenshot viewport` captures exactly the visible screen. `screenshot page` captures the full document from its top and restores the prior scroll position so fixed navigation is not misplaced in the image.
- `logs` returns recent browser warnings, errors, and failed network requests. Server startup and Python logs are in the session's `server.log`.
- `wait-settle` waits for observed API requests, fonts, and two paint frames. It does not prove that arbitrary animations or delayed jobs have finished. Workflow commands additionally wait for their actual responses or enabled controls.
- `evidence` writes both viewport and full-page screenshots, an accessibility snapshot, diagnostics JSON with viewport/scroll dimensions, and a Playwright trace chunk. Each file gets a new name. Failures capture the same evidence automatically. Trace chunks cover activity since the previous capture; preserve earlier chunks when investigating a longer flow.

After a failed action, inspect evidence and run `doctor`. Reset the affected demo or use `new-session` before retrying if the page state is uncertain. If UI labels change, update the command selectors and rerun the control tests; do not change product behavior to make the utility pass.

## Isolation and lifecycle

Control defaults to ports 5193 for commands, 5194 for the web app, and 8011 for the API. It never attaches to the manual 5173/8000 instance. To run a second independent session, set distinct `KAPUR_CONTROL_PORT`, `KAPUR_CONTROL_WEB_PORT`, and `KAPUR_CONTROL_API_PORT` environment values before `start`; use the same control port in its command terminals.

The local command endpoint binds to loopback and requires a session token stored in `.kapur/control-<port>.json`. Do not commit or share this file. A live duplicate start fails. `doctor` compares the owned API instance and data directory through both direct and proxied health endpoints before driving the UI.

Every start creates a fresh `.kapur/control-data-*` directory. The API initializes SQLite as needed; bundled fixtures supply the seed data and are never rewritten. This prototype has no sign-in or staging environment, so no test credentials are needed. `stop` or Ctrl+C closes owned service processes and removes that temporary directory. Downloads and other evidence stay in `.kapur/control-evidence/<instance>/`, outside Playwright's replaceable `test-results/` directory. Download any server artifacts you need before stopping.

After a hard OS/process crash, automatic cleanup cannot run. Do not delete scratch directories or kill processes based only on a stale connection file. Check the specific listener/process ownership first.

## Verify the utility

```powershell
npm run verify:control
```

The check starts a separate instance on ports 5293/5294/8111, drives all three workflows, checks literal CSV contents, unapproved and repeated-run failures, evidence persistence, fixture hashes, fresh browser storage, and owned-process cleanup. It also checks that an occupied app port fails without terminating the unrelated listener. Product regression coverage remains in `npm run verify` and the Python runtime tests.
