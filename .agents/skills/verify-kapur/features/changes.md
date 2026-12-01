# Changes verification guide

Product 1, **Review revisions**, opens at `/changes` with the prepared partly fixed SYN-001 comparison already computed. Follow `.agents/skills/verify-kapur/SKILL.md` for launch, doctor, `npm run verify:all`, retained evidence, and browser review. Do not alter Products 2 or 3 while working on this workflow.

## Browser journey

1. On fresh load, inspect the five-row aligned comparison. Expect 3 changed calculation values, 1 stale passage, 1 unable-to-check reference, 3 of 5 matching v2, and 2 of 3 changed values fixed. The 2-year outflow row says No change even though 1.10 and 1.1 use different formatting.
2. Open the stale report value and confirm paragraph 2 is highlighted with its Still old verdict. Inspect the finding's baseline, revised, and report boxes, the exact passage, and the What to do instruction.
3. Open the Example listbox with the keyboard and select Original report — 0 of 3 fixed. Expect 3 stale, 1 unable, 1 of 5 matching v2, and paragraph 3 at 12,000 ft³. Its two variant differences are paragraphs 1 and 3.
4. Download the Markdown and JSON pass-on. Confirm visible filename feedback, matching computed totals, exact source locations, history and fingerprints. JSON `packet` is `partially_corrected` for the default example, never `corrected`.
5. Flag a finding with a note, dismiss another with a reason, reload, and confirm the decisions and pass-on persist. Missing B-02 coverage remains visible even if its finding is dismissed. Reset and confirm a fresh run has no inherited decisions.
6. Exercise all three themed listboxes by keyboard. Inspect desktop, tablet, and phone widths; the page itself must not overflow horizontally, while the comparison table may scroll inside its region. Check the source dialog bounds and reduced-motion focus behavior.

The automated suite in `verification/changes.spec.ts` covers this journey and deterministic mutation cases for exact fact keys, decimal normalization, invalid numeric values, missing or duplicate sources, incompatible units, and values matching neither revision. `verification/keyboard.spec.ts`, `verification/shell.spec.ts`, and the control CLI add keyboard, navigation, responsive, and download checks. Preserve generated evidence under `.kapur/verification-evidence/`.
