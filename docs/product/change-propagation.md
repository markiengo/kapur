# Product 1: Review revisions

December 1, 2026. This is a local pre-submission comparator for the fictional Cedar Creek Site Improvements project, SYN-001. The prepared JSON extracts represent engineering calculation results; they are not an AI model or a live HydroCAD import. The app checks five mapped report facts deterministically, flags mismatches, and leaves all report edits and sign-off to people outside the demo. It does not inspect drawing sets, write report text, or establish readiness to issue.

## Design decision

The main Compare screen shows one aligned table with Baseline calculation results (v1), Revised calculation results (v2), and Report R2. Each fact remains visible, including the numerically unchanged 1.10 / 1.1 cfs row and the B-02 row without a calculation source. Changed values show the old and new numbers and the delta. Every report value has a labeled verdict and opens its exact paragraph in the source viewer. The comparison runs on initial load; Recompute comparison creates a fresh run ID and timestamp and focuses the table.

The default is **Partly fixed report — 2 of 3 fixed**. The selector also offers **Original report — 0 of 3 fixed**. Finding type, review state, and example use themed keyboard-accessible listboxes. Findings retain the three source boxes, passage quotation, reviewer note, and Flag / Dismiss decisions. A What to do line gives the report author a specific action in Word. A review decision does not edit the report.

**Review pass-on — for the report author** groups awaiting, flagged, and dismissed findings and keeps unresolved source coverage visible. Markdown and JSON downloads contain source locations, decisions, notes, history, and input fingerprints. Each download confirms its filename in the app. The JSON packet identifier is `partially_corrected` for the default example.

## Fixture truth

| Fact | v1 | v2 | Partly fixed report R2 | Original report R1 |
| --- | ---: | ---: | ---: | ---: |
| B-01 10-year peak outflow | 3.2 cfs | 3.8 cfs | 3.8 cfs | 3.2 cfs |
| B-01 100-year peak water level | 812.4 ft | 812.7 ft | 812.4 ft | 812.4 ft |
| B-01 100-year storage volume | 12,000 ft³ | 13,500 ft³ | 13,500 ft³ | 12,000 ft³ |
| B-01 2-year peak outflow | 1.10 cfs | 1.1 cfs | 1.1 cfs | 1.1 cfs |
| B-02 10-year peak outflow | absent | absent | 2.4 cfs | 2.4 cfs |

The two reports differ in paragraphs 1 and 3 only. Comparison uses normalized decimal equality within matching units and an exact fact key: project, scenario, basin, event, and metric. The default produces 3 changed calculation values, 1 stale passage, 1 unable-to-check reference, and 3 of 5 references matching v2. The original produces **3 stale passages and 1 of 5 matching references**, with 0 of 3 changed values fixed. The request's stated 2 stale / 2 of 5 original totals conflict with its required paragraph values; those totals described the storage-value bug and must not be hard-coded.

## Verification

Run `npm run verify:all` from the repo root. The `verify-kapur` skill describes the full gate and browser review. `verification/changes.spec.ts` covers initial display, source inspection, keyboard selection, computed totals for both examples, Markdown and JSON agreement, review persistence, failures, responsive screens, and deterministic mutation cases. `verification/keyboard.spec.ts`, `verification/shell.spec.ts`, and the control CLI also exercise Product 1. Inspect the rendered desktop and phone screens, not just test results.
