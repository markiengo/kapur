# Knowledge

## Sub-features

- Find a supported answer in ten prepared documents, using only current versions.
- Inspect an exact highlighted passage, document revision, status, and synthetic label.
- Browse superseded D2 and follow its replacement to D3 without making D2 answer evidence.
- Distinguish an unsupported question from a failed request, invalid evidence, and changed sources.
- Download a reproducible answer receipt, reopen completed answers after reload, and reset only Knowledge.
- Choose a question category, cancel a pending search, and inspect older saved evidence explicitly after sources change.

## How to get to it (user POV)

Open **Find project guidance** from the workspace navigation. Type a question or select one of the examples, then select **Find answer**. The route and control CLI name remain `knowledge`.

## Driving it with Playwright

Run `npm run verify -- verification/knowledge.spec.ts` to drive Knowledge alone. Use separate ports and an explicit output directory when running alongside other workers, as described in the main skill. Eleven tests cover the following acceptance targets:

The added journeys ask a two-part question answered by D8 and D9, a partly answerable question with an explicit unsupported clause, and a superseded-only question. They also run the three visible proof questions, inspect a citation, download the answer, and check that all ten original evaluation questions are offered in the UI.

| Criteria | Verification |
| --- | --- |
| KR-01, KR-02; APP-01, APP-02 | Ten independently available synthetic documents; categorized prompts and typed questions use the same answer endpoint; empty and oversized input are blocked. |
| KR-03, KR-04, KR-07 | Q03/Q04 cite current D3 v2; every extracted claim matches its real section exactly; D2 is inspectable and links to D3. |
| KR-05; APP-05, APP-06 | Open and close citations with focus restoration; the selected passage is visible on mobile; source/answer screenshots at 1280, 1440, and 390 pixels; no page overflow. The shared keyboard suite covers a complete keyboard journey. |
| KR-06, KR-12; APP-07 | Legal limits, deadlines, cost, timing, named-person identity, and unavailable project revision details are refused without citations; service/library failure and invalid evidence are distinct recoverable errors; unavailable corpus raises HTTP 503. |
| KR-08 | Pending state disables duplicate submissions; reset cancels a held response; a late response cannot replace a newer answer; failed work cannot resurrect the previous saved answer on reload. |
| KR-09 | The original ten-question oracle plus paraphrases, new-source questions, and unsupported detail variants record 52 individual outcomes, passages, citations, and assertion failures. Procedural questions are contrasted with unavailable project methods, assumptions, values, and schedules. |
| KR-10; APP-03 | A temporary corpus changes D3's reviewer requirement and fingerprint, and the actual answer engine returns the changed fact. Original fixture bytes remain intact. |
| KR-11, KR-13; APP-08, APP-09 | Persistence beyond 20 turns without silent eviction, prior-answer citations and downloads after reload, cancel/reset behavior, source-change notice and explicit saved-snapshot inspection, legacy-storage recovery, and independent deterministic replay of the exported corpus snapshot. |
| APP-04, APP-10 | Synthetic labels, JSON exports, consequential screenshots, traces, and a reproducible recorded browser journey retained by the runner. A five-minute human demonstration remains a rehearsal target, not a measured usability result. |

Review `knowledge-evaluation.json` for each question's result and failed assertions. Browser proof includes `knowledge-initial-1440.png`, `knowledge-citation.png`, `knowledge-recoverable-error.png`, `knowledge-pending.png`, `knowledge-stale-corpus.png`, `knowledge-multisource-1280.png`, `knowledge-multisource-1440.png`, `knowledge-multisource-390.png`, and `knowledge-mobile-source.png`. Videos and trace archives accompany each browser journey.

The new conversation journey adds `knowledge-conversation-desktop.png`, `knowledge-drainage-mobile.png`, and `saved-drainage-answer.json`. It asks the drainage issue question, asks a calculation handoff question, confirms a vague follow-up is refused, reloads, reopens the drainage answer, inspects D7's exact passage, and exports that answer's D7/D3 evidence.

The answer JSON includes `runId`, `completedAt`, the submitted action/question, engine mode, exact citations, and `corpusSnapshot`. The snapshot is a canonical JSON string containing source metadata, passages, and retrieval terms, with its own SHA-256 in `corpusSnapshotFingerprint`. `corpusFingerprint` identifies the original source file bytes. Parse the snapshot and call `api.knowledge.answer(question, documents, corpusFingerprint)` to reproduce status and citations; run identity and timestamp are new for each execution. The test performs this replay from the downloaded artifact.

## Gotchas

The app deliberately uses extractive answering, with no configured live model or fallback pretending to be one. It returns literal current passages, including explicitly related support for Q09 and the drainage checklist. Retrieval normalizes simple word inflections and conversational filler, requires coverage of meaningful question terms, checks timing/quantity requests, and respects section-level unsupported terms. It is suited to focused questions about the supplied corpus; broad synthesis, arbitrary synonyms, named-person lookup, and historical-policy answering are outside this demo's capabilities. The evaluation oracle is test data, never the production answer lookup.

New procedural sections declare answer scope, supported actions, and fields whose values are not supplied. The guide may say to record a calculation method without establishing that method. Temporal checks distinguish a recheck trigger from a future schedule. Evaluation pairs unsupported value/schedule requests with supported checklist, handoff, register, and conditional recheck questions.

Starting a search clears the active selection and retains completed turns. A failure or cancel cannot resurrect the previous selection on reload. Completed answers remain in `sessionStorage` without a 20-turn eviction; each turn stores its own source snapshot, and each query matches independently. A valid older single-answer record migrates into a one-turn conversation. Malformed saved evidence prompts recovery without rendering unverifiable citations.

Changed documents prompt a new search. **Inspect saved snapshot** opens the original evidence with an explicit historical notice, and its source status reads **Current when saved**. Reset cancels pending work and clears the question, conversation, source selection, and transient errors without changing corpus files or downloaded evidence. A tab's storage quota can prevent persistence; the UI then offers downloads through a visible storage warning.
