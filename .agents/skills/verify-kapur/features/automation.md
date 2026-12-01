# Automation

## Sub-features

- Record table operations and inspect the generated JSON recipe and Python.
- Approve and run the recipe on a prepared export.
- Inspect the execution receipt and download the generated CSV.
- Resume the saved recipe and selected run after reload. Approvals are never restored.
- Save multiple named recipes in the local library and load their steps into review with fresh approval.
- Download the selected run's original input, executed recipe, and executed Python even after editing the current recipe.

## How to get to it (user POV)

Open **Automate a report** from the workspace navigation. Export A is the demonstration input. A fresh browser shows the bundled four-step recipe with two of six rows retained. **Reset demo and erase run history** first opens an in-page warning; **Reset and clear run history** confirms it, clearing the approver name and disabling Approve until a new name is entered. Canceling reset preserves the name. **View source rows** reveals all six. An enabled **Add filter** shortcut starts a new recording with `Scenario = proposed` and narrows the source to four rows. The route and control CLI name remain `automation`.

## Driving it with Playwright

Select **Record table steps**, then record the proposed-scenario filter, 10-year-storm filter, column selection, and ascending basin sort. Review the recipe and Python. Switch **Input export** to Export B, enter an approver name, select **Approve this run**, and click **Confirm approval** in the page before selecting **Run automation**. Confirm there is no native browser dialog and that canceling the in-page approval keeps Run disabled. Verify that the executed output contains B-01 with 3.6 cfs and 10800 ft³, and B-02 with 2.2 cfs and 7500 ft³. Compare the downloaded file with the literal expectation in [the product spec](../../../../docs/product/task-automation.md). Verify the execution receipt and its outcome.

Reload before and after execution: the recipe, input choice, and selected historical run remain usable, while **Run automation** requires a fresh approval. Select an older run in **Run** and confirm its displayed rows, **Summary CSV**, **Run receipt**, **Executed recipe**, **Executed Python**, and **Run input CSV** all belong to that run. The Recipe/Python buttons in the reusable-workflow panel download the current draft; the execution-history links download the selected execution's snapshots. Editing the draft must not change historical proof.

Use **Edit steps** and **Undo last step** to remove an operation, append supported operations, or rename the recipe, then finish and approve again. A valid recipe with `scenario = proposed` followed by `scenario = existing` returns zero rows and a header-only CSV. A rejected attempt must show its explanation and **Reload preview**, with no prior CSV presented as the current result. Previous runs remain available in the Run selector.

After **Finish recording**, select **Save recipe**. Record a second recipe with the 100-year storm and a distinct name. Reload and confirm that **Saved recipe** contains both names. Select either name and **Load recipe**, then inspect **Generated Python** and the transformed rows. Loading always returns to review and disables **Run automation**, including when loading the already approved recipe. Execute the loaded 10-year recipe on Export B and compare its CSV and receipt with the literal expectation above.

An existing name, ignoring case and repeated spaces, changes the save action to **Update saved recipe**. Confirm that editing the draft leaves the saved steps untouched until this action is selected. The reset warning must explain that the current session's runs disappear from this page while saved recipes and downloads remain. Canceling reset must preserve the current run; confirming it starts a new draft and run session. The library holds 12 recipes. A new name at that limit explains the limit and disables save; an existing name can still be updated.

Inject malformed JSON, unsupported storage versions, unsupported operations, duplicate columns, steps that refer to removed columns, or a library larger than 65,536 characters into `kapur.automation.recipes`. Reload and check the recovery notice. Valid entries in a partially damaged library remain available. No loaded recipe can restore approval. Simulate a storage quota failure and confirm that no save success is reported and the current Python remains available.

## Acceptance coverage

| Criteria | Evidence |
| --- | --- |
| TA-01–04 | Browser journey checks the bundled four-step initial and reset states, first-load Add filter shortcut, exact six source rows, literal A preview, JSON/Python, unchanged recipe on B, and visible input identity. |
| TA-05–06 | API checks reject absent approval, changed input, arbitrary code, and concurrent duplicate requests. Python checks change bytes under the same filename and change recipe/code, assert no subprocess or run workspace starts, then execute only after fresh approval. Browser checks input/edit/reload invalidation. |
| TA-07–08 | Browser executes A and B, compares displayed and downloaded outputs with literal expected CSV, verifies hashes/receipt fields, and reloads the recipe plus historical selection. Python checks immutable input/code snapshots and session-scoped artifacts. |
| TA-09 | Python checks missing columns and non-numeric values; API rejects unsupported operations. Browser response interception exercises the precise validation error and recovery UI. |
| TA-10 | Both browser and API execute a real zero-match recipe and verify the explicit empty outcome and header-only CSV. |
| TA-11 | Python injects interpreter failure and timeout at the subprocess boundary, retains diagnostics, consumes approval, and rejects output download. Browser interception verifies failure presentation and rejection after a previous success; the API duplicate test starts exactly one run. |
| TA-12 / APP-08–09 | Reset clears the current Automation draft and run session, preserves the named library, and returns to Export A after reload. Prior downloads survive, and bundled source fingerprints remain unchanged. Run receipt and executed artifacts preserve exact input/recipe/code identities. |
| TA-13–15 | Browser saves separate 10-year and 100-year recipes, reloads both, checks exact generated steps, and executes the loaded 10-year recipe on B. It checks explicit name updates, same/different recipe approval invalidation, reset preservation, malformed storage, strict record validation, the 12-recipe limit, and quota failure. Python executes the 100-year recipe on B after rejecting the first recipe's approval. |
| APP-05 / APP-10 | Screenshots and videos capture initial, recording, approval, run, validation/failure/zero-row states; layout checks run at 1280×800, 1440×900, and 390×844. Inspect these visually, including phone CTA text and failure color. Shared keyboard coverage lives in `verification/keyboard.spec.ts`. |

Run `npm run verify -- verification/automation.spec.ts --output .kapur/<unique>-automation-evidence` and `.venv/Scripts/python -m unittest verification.automation_runtime_test -v`. Set isolated web/API ports for parallel work. The browser output directory retains recipe/Python downloads, A/B/source CSVs, receipts, screenshots, trace archives, and videos; choose a new directory on each run to preserve proof.

## Gotchas

Switching input invalidates approval. Preview rows are distinct from the executed output. Verify the unapproved execution case at the API as well as in the browser.

Current draft storage contains no approval token. A rejected request clears the active output until a new run finishes or the user explicitly selects a historical run. A running receipt loaded after page reload is polled until it reaches a terminal state. Timeout logs can contain both stdout and stderr; a failed run never offers Summary CSV. Generated code stays read-only and the runner regenerates only the allowlisted recipe operations.

The named library stores only ID, name, ordered steps, and update time. It is local to this browser. Loading regenerates code and fingerprints through the API and never restores approval. Reset preserves named recipes. Source exports and execution snapshots remain independent of library updates.
