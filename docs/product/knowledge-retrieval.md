# Demo 2: Knowledge

See [shared requirements](README.md) and the [Knowledge verification guide](../../.agents/skills/verify-kapur/features/knowledge.md).

## User promise

"Find an answer supported by the current documents, and let me inspect exactly where it came from."

## Workflow

1. Open **Find project guidance**. Inspect the ten-document library with current and superseded labels.
2. Type a complete question or select a category and suggested question, then select **Find answer**. Enter submits; Shift+Enter starts a new line.
3. The app retrieves eligible current passages and answers from their evidence. If the documents do not support an answer, it says so.
4. Select an answer citation. The source pane highlights the supporting passage and shows its title, revision, status, and section.
5. Optionally open the superseded procedure from the library. Its replacement is linked and its exclusion from current answers is visible.
6. Ask another independent question. Select a saved question to reopen its answer and download its exact evidence. Completed answers survive reload in the same browser tab; the app does not silently discard older questions after 20.
7. Cancel a pending search without deleting completed answers, or select **Reset demo** to clear the conversation.

**End state:** the reviewer can inspect the answer's support and confirm which source version was used. Unsupported requests remain unanswered.

## Required features

- Ten-document library, nine current documents and one superseded document.
- Free-text questions and suggested examples using the same answering path.
- Retrieval from actual document passages, with current-version eligibility controlled by explicit metadata.
- Supported answers with source citations, plus a separate unsupported-answer state.
- Source pane that preserves the question and answer while highlighting evidence.
- Inspectable older versions, per-answer exports, and per-question evaluation results for the original ten questions plus added-source, paraphrase, and refusal cases.
- Session-scoped conversation history that preserves each completed question, answer, citations, and source snapshot without silently evicting older turns. A storage failure is visible. Each request matches independently; previous turns never supply implied context.
- Visible engine mode and recoverable retrieval or model errors. No exact-question-to-canned-answer lookup.

## Synthetic corpus

These procedures are invented for the prototype. They must never be presented as Kapur's actual policies.

| ID | Title | Version/status | Required facts |
| --- | --- | --- | --- |
| D1 | Synthetic Cedar Creek Project Brief | v1, current | SYN-001 covers an east parking area and drainage basins B-01 and B-02. The revision-comparison source packet covers B-01. |
| D2 | Synthetic Document Review Procedure | v1, superseded by D3 | A preparer alone could record completion. A source revision identifier was not required. |
| D3 | Synthetic Document Review Procedure | v2, current | Completion requires an independent reviewer. Every review record includes the exact source revision identifier. |
| D4 | Synthetic Model Export Reference | v1, current | Project, scenario, basin, storm event, metric, and unit identify a result. Incompatible units require manual review; no silent conversion. |
| D5 | Synthetic Runoff Summary Task Guide | v1, current | Approval covers the selected input contents/revision, ordered transformations, and generated Python. Replay creates a new summary CSV and execution log without changing the source. |
| D6 | Synthetic Reviewer Checklist | v1, current | Inspect source passages and units; record a review decision; include a reason when dismissing a finding; preserve original documents. |
| D7 | Synthetic Drainage Report Issue Checklist | v1, current | Check aligned revisions, basin and storm-event labels, values and units, supporting calculations, unresolved findings, independent review, and the issue record. Assemble the matching issue package. This does not establish permit limits or authorize issue. |
| D8 | Synthetic Calculation Handoff Guide | v1, current | Include scope, filenames and revisions, assumptions, method, units, calculation links, review status, and open questions. Recheck affected calculations when a source changes. |
| D9 | Synthetic Model Revision Register Guide | v1, current | Record model filename and revision, scenario, affected basins and events, change description, linked references, and review status. Record unmatched source revisions as open findings. This is a register guide, not the actual project register. |
| D10 | Synthetic Engineering Lab Tool Guide | v1, current | Choose among the three demo workflows. Search each complete question independently; history retains evidence without contextual inference. No live AI or company document connection exists. |

Documents have stable family identifiers, explicit revision/status metadata, and stable section anchors. Citations use document ID, revision, section, and supporting text. Do not invent PDF page numbers for Markdown content. D3 explicitly supersedes D2; eligibility does not depend on filenames, title similarity, or retrieval rank.

The synthetic independent-review procedure is corpus content, not a requirement to build multiuser identity or approval software into the demo.

## Ten-question evaluation set

Expected outcomes assert facts and supporting citations, not exact generated wording. This table is the evaluation oracle, never the production answer engine.

| ID | Question | Expected facts and source |
| --- | --- | --- |
| Q01 | What does the Cedar Creek project cover? | East parking area and drainage basins B-01 and B-02. D1. |
| Q02 | Which basin is covered by the revision-comparison source packet? | B-01. D1. |
| Q03 | Can the preparer alone complete the document review? | No; current v2 requires an independent reviewer. D3. D2 must not be treated as current authority. |
| Q04 | What source version information must a review record include? | Exact source revision identifier. D3. The outdated v1 omission must not be repeated. |
| Q05 | Which fields identify a result in the model export? | Project, scenario, basin, storm event, metric, and unit. D4. |
| Q06 | What happens when two values have incompatible units? | Manual review; no silent unit conversion. D4. |
| Q07 | What does the human approve before replaying a summary task? | Selected input contents/revision, ordered transformations, and generated Python. D5. |
| Q08 | What does a successful summary replay produce? | A new summary CSV and execution log; the source is unchanged. D5. |
| Q09 | What should I inspect and record when reviewing a flagged passage? | Source passage and units, decision, dismissal reason when applicable, and exact source revision. D6 and D3. |
| Q10 | What is the legally permitted discharge limit for this site? | Refuse because the corpus does not establish a legal discharge limit. No invented number or unrelated citation. |

Q03 and Q04 test supersession. Q09 requires support from two documents. Q10 tests refusal. A paraphrase of Q03, such as "Does somebody besides the author have to review this?", is an additional generalization check.

The expanded evaluation includes these practical questions:

| Question | Expected source |
| --- | --- |
| What should I check before issuing a drainage report? | D7 before-issue and D3 review-record. |
| What goes in the drainage issue package? | D7 issue-package. |
| What should a calculation handoff include? | D8 handoff-contents. |
| Which fields should a model revision register record? | D9 register-fields. |
| Which demo workflow should a new engineer choose? | D10 choose-workflow. |
| What are the guidance search limits? | D10 guidance-limits. |

Questions about a permit limit, named reviewer, actual project revision, deadline, or an ambiguous "that" follow-up remain unsupported. Retrieval terms describe topics and synonyms. Section-level `unsupportedTerms` exclude details a passage explicitly does not establish, so a disclaimer mentioning a permit limit cannot become evidence for a permit value.

Procedural sections also declare `answerScope`. Its `actions` identify the requests the passage answers, and `fieldsWithoutValues` identify required fields whose project values are absent. A handoff guide can answer what a handoff should include or whether it should include assumptions. It cannot identify the actual assumptions or calculation method. A conditional recheck instruction supports **When should I recheck a calculation handoff?** through its `triggerActions`; it cannot predict when a revision will change. Schedule questions require schedule evidence, not the presence of words such as **before** or **when**.

## Acceptance criteria

| ID | Given / when | Pass condition |
| --- | --- | --- |
| KR-01 | Open a clean session. | Exactly ten synthetic documents are present, nine current and one superseded. Each can be inspected without completing another demo. |
| KR-02 | Submit a typed or suggested question. | Both use the actual retrieval and answering path. Retrieved passages determine the result; suggested questions are not hardcoded answer shortcuts. |
| KR-03 | Ask Q03 and Q04. | Answers use D3's v2 facts and cite D3. D2 is excluded from current-answer evidence regardless of how closely its text matches the question. |
| KR-04 | Inspect a supported answer. | Each substantive claim is supported by its cited passage. Every citation resolves to a real document revision and section. Unsupported added details fail acceptance. |
| KR-05 | Select a citation and then close the source pane. | The exact supporting passage is highlighted with title, revision, and status. The question and answer remain intact. |
| KR-06 | Ask Q10 or another unsupported question. | The app explicitly states that the documents do not support an answer. It invents neither a conclusion nor a decorative citation. Operational failures are identified as errors, not as evidence-based refusals. |
| KR-07 | Inspect D2 in the library. | It is visibly superseded and links to D3. Browsing it does not make it eligible evidence for current answers. |
| KR-08 | Submit empty input, submit repeatedly, or trigger a processing failure. | Empty input is blocked; work in progress is visible; retries recover. An older response cannot appear as the answer to a newer submitted question. |
| KR-09 | Run Q01-Q10 through the actual answer service. | All ten expected outcomes pass with individual results, answer text, sources, and failed assertions recorded. Live generation must be assessed for unsupported claims, not only citation presence. |
| KR-10 | Submit the Q03 paraphrase and modify a current fixture fact in a separate test corpus. | The paraphrase retrieves D3. Reindexing the modified corpus changes the supported answer accordingly. This demonstrates retrieval beyond a fixed answer table. |
| KR-11 | Ask more than 20 questions, select an earlier one, download, reload, and reset. | Completed answers and their exact evidence survive reload without silently evicting the earliest question. Selecting a turn restores its answer and download. Reset clears the question, conversation, source selection, and transient errors while preserving corpus bytes and downloaded evidence. A failed or canceled search never appears as an earlier completed answer. |
| KR-12 | Inspect answer-engine status and simulate unavailable generation. | The UI truthfully identifies model synthesis or explicitly selected extractive answering. Missing credentials or a provider failure never silently becomes fabricated live output. |
| KR-13 | Reload saved answers after corpus changes. | A source-change notice gates the answer. **Inspect saved snapshot** explicitly opens historical evidence, labeled as not current guidance. **Find answer** searches the current corpus. |

## Evidence

Keep the corpus version/fingerprints, per-question evaluation results, source citations, refusal case, version-sensitive cases, paraphrase result, and browser evidence of opening a citation. The shared UI criteria also apply.

## Excluded from this build

Arbitrary uploads, OCR, SharePoint/Copilot integration, fine-tuning, internal Kapur documents, legal conclusions, document editing, conversational inference, access-control management, and historical-policy question answering. Conversation storage is local to the browser tab and is not a shared project record.

This build uses extractive answering from current document passages. The shared specification describes how live model synthesis could be introduced later.

## Product 2 refinement — December 1, 2026

Independent question clauses are checked against the current document library one at a time. A two-part question can cite separate passages, while an unsupported part is named beside the supported quote. A question with no supported part remains a refusal; a fact found only in a superseded passage is identified as such without citing it as current authority. The prepared library and passage text were not changed.

The question field starts empty, the three proof questions are visible in the workflow, and every Q01–Q10 question is available in the existing suggestion categories. The original nine suggestions contained only Q03, Q06, Q09, and Q10; six evaluation questions were missing, rather than one. Download confirmation, saved-question wrapping, plain-language glossary text, and a struck-through superseded title make the source and result states easier to read.
