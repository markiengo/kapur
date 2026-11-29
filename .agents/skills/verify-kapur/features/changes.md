# Changes

## Sub-features

- Compare model revisions and inspect the report's cited passages.
- Record review decisions with optional follow-up notes and required dismissal reasons.
- Read grouped handoff items and download the Markdown handoff alongside JSON evidence.
- Recompute findings with the partially corrected report.
- Inspect all five mapped report references, including values already current.
- Recover from failed loading, comparison, restoration, and review requests.

## How to get to it (user POV)

Open **Review revisions** from the workspace navigation. The prepared baseline is available on entry. The route and control CLI name remain `changes`.

## Driving it with Playwright

Open the demo and select **Compare revisions**. Verify three model changes, two stale references, and one reference that cannot be checked. Open each of the three source links from a finding; verify the document revision and highlighted content, then close with Escape and confirm focus returns to the link. Record a follow-up or dismiss with a reason. Reload and confirm the decision is still visible.

Filter by **Finding type** and **Review state**. The detail panel must show a visible queue item; an empty filter has no decision buttons. Under the Unreviewed filter, saving a decision advances to the next visible item. Finish all three decisions and confirm **Review decisions complete** appears alongside the unresolved source-coverage notice.

Expand **Report reference coverage**. Storage volume and the 2-year outflow are Current. Inspect their values and open a paragraph from the disclosure. Download the review evidence and check its run ID, input fingerprints, state transitions, timestamps, reasons, and five reference classifications. Select the partially corrected report and verify a new run with three model changes, one stale reference, one unchecked reference, and no inherited decisions.

Read **Review handoff** below the queue. Confirm its awaiting, flagged, and dismissed counts match the saved comparison regardless of queue filters. Enter a follow-up note, flag the first finding, and dismiss the second with a reason. Select **Download review handoff** and inspect the actual `.md` file. It must contain all three groups, exact source values and locations, both recorded notes, timestamps, run identity, and input hashes. Reload and download again; the contents must be identical. Use a handoff source link and close it with Escape. Use **Review paragraph-5** to return to the missing-source finding with keyboard focus on its details.

Dismiss the B-02 finding with a reason. The queue is complete, but the handoff must retain 1 of 5 unable-to-check references, the missing-source reason, and the limit on readiness to issue. Reset, compare again, and confirm the fresh handoff has no inherited notes or decisions. Earlier downloads must remain intact.

The baseline journey, exported JSON, screenshots, and video are saved by `verification/changes.spec.ts`. The video records the comparison, citations, all review actions, evidence download, variation, and reset, demonstrating a reproducible sequence. Use that sequence for a human rehearsal with a five-minute target; automated timing is not a measured usability study.

## Acceptance coverage

| Criteria | Regression evidence |
| --- | --- |
| CP-01, CP-02, CP-06, CP-08–CP-12 | Complete browser journey: prepared identities/synthetic labels, exact totals, all source links, keyboard focus restoration, both decision types, empty-reason rejection, filters, reload, export, new run, reset, byte hashes. |
| CP-03–CP-05, CP-07 | Computation mutations: decimal normalization, each fact-key dimension, report current/stale/different, absent/duplicate sources, invalid and non-finite values in both revisions, incompatible units, changed model value, and corrected report. |
| APP-07, APP-08 | Initial-load, compare, example-load, restore, and decision failure/retry paths. Failed comparisons expose no stale result/download; transient restoration retains its saved ID; expired IDs recover to the sample. Blank dismissal is also rejected by the live API. |
| APP-08, CP-09 | Legacy SQLite record restores classifications from its captured documents while retaining decisions/history, without consulting today's fixtures. |
| APP-04, APP-09 | Exported JSON includes synthetic identity, captured inputs and hashes, results, source anchors, and review actions; source files remain unchanged. |
| APP-05, APP-06, APP-10 | Initial/results screenshots at 1440×900, 1280×800, 768×1024, and 390×844; contained keyboard-focusable tables, source-dialog bounds, Escape/focus checks, trace and video. Shared keyboard-only checks live in `verification/keyboard.spec.ts`. |
| CP-13, CP-14 | Downloaded Markdown for awaiting, mixed, fully reviewed, and reset comparisons. Exact group membership, values, source anchors, notes, transitions, timestamps, fingerprints, missing-source limitations, byte-identical reload export, and source-byte preservation. Handoff source links restore focus; Review/Revisit resets filters and focuses the selected finding. |

Isolated command used for the completed pass:

```powershell
$env:KAPUR_WEB_PORT='5383'
$env:KAPUR_API_PORT='8210'
npm run verify -- verification/changes.spec.ts --output .kapur/enrich-changes-evidence-final
```

Six tests cover the complete journey, handoff downloads and persistence, operation failure/retry, restore/review persistence, responsive screens, and deterministic mutations. The handoff test preserves five Markdown downloads in its evidence folder. Inspect the screenshots and video as well as the assertion results. Evidence remains after the runner removes its temporary database.

## Gotchas

The review changes the decision history only. Compare the bundled fixture bytes before and after the journey when verifying source preservation. A missing source is not a numeric conflict. A completed review queue does not establish complete source coverage or verify the whole report. The coverage disclosure describes prepared mappings, not automatic relationship discovery. Use combobox role locators for the queue filters. The reason field is labeled **Dismissal reason or follow-up note**; existing partial-label locators still work. Both decision types persist its text in the same history record. No separate handoff storage or API schema is required.
