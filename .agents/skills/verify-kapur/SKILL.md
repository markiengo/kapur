---
name: verify-kapur
description: Launch and verify Kapur's three engineering demo workflows in the local browser, preserving screenshots, traces, and generated evidence.
---

# Verify Kapur

Run from the repository root. Install with `npm ci`, `python -m venv .venv`, `.venv/Scripts/python -m pip install -r requirements.txt` on Windows, and `npx playwright install chromium`. On macOS/Linux use `.venv/bin/python`.

## Launch and doctor

Run `npm run dev` in its own terminal. Open http://127.0.0.1:5173 after Vite and FastAPI start. Run `npm run doctor` from a second terminal to check both ports and confirm the UI serves the same API instance. Doctor reports the runtime data directory and SHA-256 fingerprints of the supplied fixtures. Process logs identify ports and startup failures. To run a second instance, set distinct `KAPUR_WEB_PORT`, `KAPUR_API_PORT`, and `KAPUR_DATA_DIR` values before launching it.

## Drive and evidence

Run `npm run verify:all` for the complete gate: TypeScript, production build, Python failure checks, control CLI integration checks, and Playwright workflows. It stops at the first failing stage and saves logs, browser artifacts, and `summary.json` under a fresh `.kapur/verification-evidence/` folder. Control artifacts retain their own folder, printed in the control test log. This does not overwrite earlier proof.

For interactive investigation, use the persistent [control CLI](control.md). Run `npm run control -- start` in one terminal, then issue commands in another. It starts its own app and browser on separate ports, with fresh SQLite storage and bundled fixtures. `npm run control -- help` lists commands. Prefer this utility to throwaway browser scripts. Run `npm run verify:control` to check the utility itself.

Run `npm run verify` for the browser journeys and see the [feature map](features/README.md). The runner starts its own services on ports 5183 and 8010. Use role and label locators when extending a browser journey. Preserve screenshots and trace archives from `test-results/` before repeating a run, because Playwright clears that directory when it starts. For visual investigation, open the live app in @Browser and inspect the results and source views. Open a trace with `npx playwright show-trace <trace.zip>`.

Run `.venv/Scripts/python -m unittest verification.automation_runtime_test -v` on Windows for invalid fixture and runner failure checks. Use `.venv/bin/python` on macOS/Linux. These checks use temporary fixtures.

## Parallel workflow development

Each worker owns its workflow's source, tests, and feature-map file. Assign unique web/API ports with `KAPUR_WEB_PORT` and `KAPUR_API_PORT`; pass `--output .kapur/<worker>-evidence` to `npm run verify -- <spec>`. Never run concurrent suites into `test-results/`. Run the full gate serially after integration. Control sessions also require distinct control/web/API ports as described in [control.md](control.md).

For every changed workflow, check its full sequence, output contents, reload/reset, and relevant failure cases. Inspect real initial/result/detail screens against the approved design baseline. Fix test selector drift when labels change; do not weaken expected outcomes to hide a product defect.

## Cleanup

Stop the manual launcher with Ctrl+C in its terminal. Playwright stops the processes from its own run, and the verification command removes its temporary data directory. Evidence remains in `test-results/`. Do not terminate unrelated processes by name.

Stop the interactive control session with `npm run control -- stop`. This preserves its evidence under `.kapur/control-evidence/`, closes its browser and owned service processes, and deletes only its temporary database directory. Control evidence survives subsequent verification runs.
