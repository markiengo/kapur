# Product guide

Kapur is a local, synthetic engineering workbench for the fictional Cedar Creek Site Improvements project (`SYN-001`). The three demos are independent. None edits an engineering source, issues a report, or connects to a company system. Fixture values and procedure text are examples, not Kapur policy.

| Route | Workflow | Result | Detailed contract |
| --- | --- | --- | --- |
| `/changes` | Compare calculation revisions with report passages and record review decisions | Cited findings and a downloadable review pass-on | [Changes](change-propagation.md) |
| `/knowledge` | Ask independent questions of the current synthetic document library | Supported answers with inspectable passages, or an explicit refusal | [Knowledge](knowledge-retrieval.md) |
| `/automation` | Record allowed table steps, inspect generated Python, approve, and replay on a prepared export | A summary CSV and execution record | [Automation](task-automation.md) |

The `/` overview opens each workflow in one action. Every page identifies the synthetic context, explains its input and result, and provides a reset. The workflows share visual and accessibility standards in the [interface guide](../design/README.md).

## State and evidence

- Changes stores review decisions and notes against finding identity within a review session. Switching examples or recomputing carries matching decisions and history. Reset warns before starting a new session and offers a review download.
- Knowledge answers each complete question independently from current passages. Saved questions retain their own evidence across reloads; unsupported parts of multi-part questions are named. Reset clears the local question list.
- Automation keeps named recipes in browser storage and run records in a local data directory. A loaded recipe requires fresh approval. Reset starts a new run session, clears the approver name and visible run history, and preserves saved recipes and files already downloaded.
- Exported evidence names the synthetic project, relevant source or input revisions, actions, and results. A failed operation must not claim success or display an earlier result as its output.

## Shared acceptance checks

1. Each demo starts from a prepared example and runs independently without an account, upload, or another demo.
2. Results come from the supplied fixtures at runtime. Changing a fixture changes the corresponding result; fixed display text cannot substitute for computation.
3. Citations identify exact source versions and passages. Missing evidence produces a refusal or an operational error, as appropriate.
4. Review decisions, saved questions, recipes, and run records follow their documented reload and reset behavior. Approval is never restored from browser storage.
5. Keyboard operation, visible focus, text status in addition to color, readable contrast, responsive layouts, and contained table or code scrolling work in the supported browser sizes.
6. Failure and recovery paths are explicit. Downloads and receipts identify the inputs and actions needed to reproduce deterministic results.

`npm run verify:all` runs types, the production build, Python runtime checks, control CLI checks, and browser journeys. The [verification skill](../../.agents/skills/verify-kapur/SKILL.md) explains launch, evidence, and visual review. It cannot establish engineering correctness or user acceptance; those require a human review of a real pilot.

## Scope boundary

This repository has no authentication, confidential data, company integration, arbitrary file upload, generic screen recorder, production deployment, or live AI provider. Knowledge uses an extractive answering engine labeled in the UI. The automation runner accepts only validated, generated recipes and prepared CSV fixtures; it does not calculate hydrology or certify compliance.

The original research and dated implementation notes are indexed in [docs](../README.md). They document decisions, not additional current requirements.
