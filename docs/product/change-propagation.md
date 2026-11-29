# Demo 1: Changes

See [shared requirements](README.md) and the [Changes verification guide](../../.agents/skills/verify-kapur/features/changes.md).

## User promise

"Show me what changed in a model revision and which report passages may still contain old values."

## Workflow

1. Open **Changes** with the example project loaded. Inspect **Baseline v1**, **Revised v2**, and **Narrative report**.
2. Select **Compare revisions**. The app compares the actual structured inputs and checks the report's mapped references.
3. See the changed model rows and a review queue containing affected passages and references that cannot be checked.
4. Select a finding. The detail view shows the baseline row, revised row, and exact report passage together, with identities, units, and source links.
5. Add an optional follow-up note and select **Flag for follow-up**, or enter a reason and select **Dismiss**. Both actions update the review record only.
6. Read **Review handoff**. Its groups show findings awaiting review, flagged for follow-up, and dismissed, with exact values, report locations, recorded notes, and next steps. Select a source location to inspect the passage or **Review** / **Revisit** to return to its finding.
7. Select **Download review handoff** for Markdown or **Download evidence** for the full JSON record. Load the **Partially corrected report** example to demonstrate recomputation, or reset.

**End state:** the reviewer has a readable handoff with actionable issues, recorded decisions, and explicit coverage limits. Original source documents are unchanged. Completing the decision queue does not establish readiness to issue.

## Required features

- Input previews with explicit document roles, versions, and synthetic labels.
- Deterministic numeric comparison by project, scenario, basin, event, metric, and unit.
- Separate changed-value list and affected-passage queue. Findings distinguish stale references, mismatches, and references that cannot be checked.
- Exact source-row and paragraph anchors, with highlighted content in a source viewer.
- Queue filters for finding type and review state. Review states are **Unreviewed**, **Flagged for follow-up**, and **Dismissed**.
- Timestamped review history with optional follow-up notes and required dismissal reasons.
- A handoff grouped by review state, Markdown handoff export, JSON evidence export, and a controlled input variation.

## Handoff contract

The handoff is derived from the saved comparison and its decision history. It has no separate editable copy that could drift from the findings. Follow-up notes use the same persisted reason field as dismissal reasons, with a 500-character limit. Saving another decision adds a history entry. The handoff shows its latest note alongside the complete recorded chronology in the download.

The Markdown download identifies the run, creation time, example, exact counts, source titles and revisions, row and paragraph anchors, values and units, classification reasons, review transitions, and input SHA-256 fingerprints. It includes all changed model values and a separate unresolved-coverage section. The B-02 reference stays in that section even when dismissed. Human next steps are guidance; the app does not edit source passages or certify a resolution.

Downloading the same saved comparison after reload produces the same Markdown. Reset clears the current selection without altering downloaded files or source bytes. A new comparison starts with no inherited decisions or notes. The companion JSON retains the complete captured inputs and fingerprinted review history.

## Fixture contract

Project SYN-001 is fictional Cedar Creek Site Improvements. The compared model extracts contain the **proposed** scenario for basin B-01. The narrative has five mapped references. A reference explicitly identifies its fact key and paragraph anchor. This mapping is visible prototype scaffolding, not a claim that arbitrary document relationships are discovered automatically.

| Fact | v1 | v2 | Narrative | Expected result |
| --- | ---: | ---: | ---: | --- |
| B-01, 10-year, peak outflow | 3.2 cfs | 3.8 cfs | 3.2 cfs | Model change; stale passage |
| B-01, 100-year, peak water level | 812.4 ft | 812.7 ft | 812.4 ft | Model change; stale passage |
| B-01, 100-year, storage volume | 12000 ft3 | 13500 ft3 | 13500 ft3 | Model change; narrative already current |
| B-01, 2-year, peak outflow | 1.1 cfs | 1.1 cfs | 1.1 cfs | Unchanged; no finding |
| B-02, 10-year, peak outflow | Absent | Absent | 2.4 cfs | Unable to check against the loaded source packet |

Expected baseline totals: **3 model changes, 2 stale passages, 1 unable-to-check reference**. The review queue has three findings. The B-02 reference cannot be verified from this packet, even though a different demo may contain a wider export.

Comparison uses normalized decimal equality within identical units. `3.2` equals `3.20`. There is no assumed engineering tolerance or automatic unit conversion. A report value equal to v1 but different from v2 is stale. A value matching v2 is current. A comparable value matching neither revision is labeled **Different from both revisions**, rather than guessed to be stale. A missing or ambiguous source is **Unable to check**.

The **Partially corrected report** variation changes only the first narrative reference to `3.8 cfs`. It produces 3 model changes, 1 stale passage, and 1 unable-to-check reference. Loading a variation selects a separate fixture; review actions never rewrite a fixture.

## Acceptance criteria

| ID | Given / when | Pass condition |
| --- | --- | --- |
| CP-01 | Open the fresh demo. | All three input roles, versions, and synthetic status are visible before comparison. Source content can be inspected. |
| CP-02 | Compare the baseline fixture. | The exact rows and passages above produce 3 model changes, 2 stale flags, and 1 unable-to-check finding. Unchanged and already-current references do not produce stale flags. |
| CP-03 | Compare equal normalized decimals or coincident numbers belonging to different fact keys. | Decimal formatting does not create a change. Different keys never match solely because their numbers coincide. |
| CP-04 | Check a narrative value equal to v2, equal only to v1, or equal to neither. | The three cases are respectively current, stale, and different from both revisions. The UI exposes the evidence for each classification. |
| CP-05 | Supply a missing source key, duplicate ambiguous key, invalid numeric value, or incompatible unit. | The affected reference is unable to check with a specific reason. It is never counted as correct or as a proven numeric conflict. |
| CP-06 | Open each source link from a finding. | The actual source document, revision, and exact row or paragraph appear highlighted. Returning preserves the selected finding and queue position. |
| CP-07 | Compare the partially corrected report variation. | Stale flags fall from 2 to 1 while the model-change count remains 3. A separate fixture mutation test changes a value and observes the corresponding computed result. |
| CP-08 | Flag a finding for follow-up or dismiss it. | Only its review state changes. Dismissal without a nonempty reason is rejected. Follow-up is not described as a document correction or engineering approval. |
| CP-09 | Reload after review decisions, then inspect the export. | Decisions persist. History identifies the run, input fingerprints, finding, prior and new states, timestamp, and reason when required. Export agrees with the visible state. |
| CP-10 | Compare a different input set after reviewing the previous run. | A new run is identified and findings start unreviewed. Prior decisions are not silently carried onto different input content. |
| CP-11 | Hash inputs before and after comparison, review, download, and reset. | Source bytes remain unchanged. Existing exported evidence remains available after reset and cleanup. |
| CP-12 | Complete the browser journey and inspect coverage. | Load, compare, inspect, review, export, and the variation all work. The UI distinguishes review completion from unresolved source coverage and never labels the whole document verified merely because the queue was reviewed. |
| CP-13 | Download the handoff with pending, flagged, and dismissed findings. | Group counts agree with the saved run. Exact values, source locations, recorded notes, timestamps, history, and fingerprints are present. Reload preserves the same content. |
| CP-14 | Dismiss the missing B-02 reference and finish the review queue. | The handoff still identifies the unavailable source and 1 of 5 unable-to-check references. It states that decisions do not correct documents or establish readiness to issue. Reset produces a fresh handoff with no inherited notes and preserves prior downloads. |

## Evidence

Keep the input fingerprints, expected-versus-actual assertions for both fixtures, review JSON, Markdown handoffs before and after review, and browser evidence showing comparison, source inspection, and a recorded decision. The shared UI criteria also apply.

## Excluded from this build

Arbitrary PDF extraction, live HydroCAD access, file watching, automatic dependency discovery, automatic report edits, CAD manipulation, engineering tolerances, and compliance certification. An optional LLM explanation does not determine the findings.
