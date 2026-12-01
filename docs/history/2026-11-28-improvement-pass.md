# Demo improvement pass

Historical implementation note from November 28, 2026. For current behavior, use the [product guide](../product/README.md) and verification suite.

## Goal and evidence

Keep the three workflows independently understandable and usable with prepared synthetic data. Browser rehearsal found that the six-document library cannot answer a practical drainage-report issue checklist question. Revision review records decisions but lacks a concise human handoff. Automation describes reuse but offers no named recipe shelf.

The demos help engineers select a pilot. They do not assert real Kapur policy, hydrologic correctness, or production integration.

## Sequence

1. Preserve the existing source baseline and verification utility.
2. Expand Knowledge to ten synthetic sources and a persistent conversation with independently grounded answers and per-answer citations.
3. Add a readable revision-review handoff derived from actual findings, recorded decisions, and unresolved source coverage.
4. Add a named local recipe library that restores steps for inspection and requires fresh approval before execution.
5. Verify each workflow on isolated ports, integrate, run the full verification gate, and rehearse new controls in Browser at desktop and narrow widths.

Steps 2–4 own disjoint workflow files. This repository has no initial commit; workers share the checkout with explicit file ownership rather than creating unusable worktrees. Root owns shared scripts and integration tests.

## Acceptance

- Knowledge answers new practical questions from added sources; retains prior turns and their exact evidence; supports citation inspection after reload; clearly refuses unsupported questions; introduces no live AI provider.
- Changes produces a handoff whose counts and decisions match the comparison; distinguishes recorded review completion from unresolved technical issues; downloads reproducible evidence without modifying source documents.
- Automation saves and reloads named validated recipes; persists across reload; never restores an approval token; executes the restored recipe on the selected sample and exports its actual result.
- Existing and new behavior checks, keyboard paths, production build, and runtime failure checks pass. Real Browser review confirms readable layouts and functional new actions. Evidence paths and limitations are recorded.

## Verification status

Verified on November 28, 2026. The complete gate passed TypeScript, production build, 7 Python runtime tests, 2 control CLI tests, and 32 Playwright journeys. The Knowledge evaluation inside those journeys covers 52 question outcomes, including procedural guidance, unavailable project facts, schedules, and refusals.

Final gate: `.kapur/verification-evidence/2026-11-28T23-16-40-317Z-9b2c2c14/summary.json`. Browser rehearsal and downloaded artifacts: `.kapur/browser-review/`. Decision trail: `.kapur/improvement-decisions.tsv`.

Root rehearsed all three workflows in @Browser, inspected desktop and narrow layouts, checked exact citations and downloaded values, and corrected the desktop source offset. An independent gpt-6-astra review found false-support cases in the expanded corpus and name-normalization issues in the CLI; both received fixes and regression checks. The first integrated run exposed an ambiguous test status selector, corrected by scoping it to the recipe library without changing its expected behavior. Failed evidence is retained separately.

Review limitations: another-vendor model was unavailable, and no local transcript was exposed for independent audit of manual Browser actions. The recorded observations are supported by retained downloads and reproducible automated traces. This remains a synthetic local prototype with independent extractive questions, not live conversational AI. Human pilot-selection and five-minute usability feedback remain outside this automated pass.
