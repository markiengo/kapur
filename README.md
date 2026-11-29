# Kapur Engineering Workbench

One local web app for exploring changes, document retrieval, and approved automation on synthetic examples from the fictional Cedar Creek Site Improvements project.

## Start on Windows

```powershell
npm ci
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
npm run dev
```

Open [the workbench](http://127.0.0.1:5173). The API documentation is at [localhost:8000/docs](http://127.0.0.1:8000/docs). On macOS and Linux, use `.venv/bin/python` to install Python dependencies. Stop the launcher with Ctrl+C.

## Show the demos

1. **Changes.** Compare the baseline revisions, open a source excerpt, and flag the finding with a follow-up note. Download the readable review handoff. Switch to the partially corrected report and compare again to see the stale count fall from two to one.
2. **Knowledge.** Ask what to check before issuing a drainage report and inspect its citation. Ask whether the preparer alone can complete a review, then revisit the first answer. Ask about the legally permitted discharge limit to see an unsupported response. The ten-document library is synthetic; each question is independently checked without live AI.
3. **Automation.** Record the proposed scenario and 10-year event filters, keep the three summary columns, and sort by basin. Finish recording, inspect the generated Python, and save a named recipe. Load it, select Export B, approve, then run. Download the summary and its execution record. Loading a recipe always requires fresh approval.

## Verify

Install Chromium with `npx playwright install chromium`. Run `npm run verify:all` for the complete verification set, including types, build, Python failure checks, the control CLI, and browser journeys. It saves logs, artifacts, and a JSON summary under a unique `.kapur/verification-evidence/` directory. Use `npm run verify` for only the browser/API journeys. Run `npm run doctor` while a manual instance is running to check web and API connectivity. See [verify-kapur](.agents/skills/verify-kapur/SKILL.md) for evidence and cleanup.

For individual browser actions, run `npm run control -- start` in a separate terminal. Then use `npm run control -- help` for workflow and debugging commands. The [control CLI guide](.agents/skills/verify-kapur/control.md) covers snapshots, downloads, traces, resets, and isolated sessions. Run `npm run verify:control` to test the CLI, and `npm run control -- stop` to stop its services while retaining evidence.

The [product specification](docs/product/README.md) describes the workflows and expected outputs. The [interface brief](docs/design/README.md) and [stack decision](docs/architecture/stack.md) record design and runtime choices.
