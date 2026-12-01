# Reference-led UI revision

Historical design note from November 28, 2026. For the current visual system, use the [interface guide](../design/README.md).

November 28, 2026. Implements the user's supplied wallet and fitness references in the existing Kapur app. The wallet reference guides the pale canvas, charcoal pill controls, slim navigation, rounded surfaces, and spacing. Peach, mint, lilac, and blue differentiate document roles and workflows. The engineering content remains real synthetic-fixture data.

## Decisions implemented

- Manrope variable for the interface, Geist Mono for generated code. Page headings 28–34px; section headings 20–25px; main reading text 13–15px. Small labels remain subordinate.
- Action-based navigation: Review revisions, Find project guidance, Automate a report.
- Revision input preview plots the loaded baseline and revised values. Findings precede the detailed changed-value table. Comparison moves focus and scroll to its results.
- Guidance places the source library beside the question and answer. Selecting a citation exposes the actual highlighted passage.
- Automation names the expected summary task before recording and separates recording, recipe review, and execution.
- React Router preserves the document during navigation. Motion for React supplies a shared navigation indicator and short route transitions. CSS supplies result entry, dialog, and control feedback. Reduced-motion preferences disable movement.
- Phone navigation exposes all four destinations in two rows. Wide engineering tables scroll within their own keyboard-accessible region.

## Research and attribution

These informed the implementation; the user's references and requested colors take precedence over generic skill prescriptions.

- [Unslop by Damir Sokolovsky](https://github.com/heydamir/unslop), CC BY 4.0: deliberate spacing, quiet chrome, product-specific content, and inspecting rendered screens.
- [Impeccable by Paul Bakaus](https://github.com/pbakaus/impeccable): hierarchy, critique, and interface clarity.
- [Taste skills](https://github.com/Leonxlnx/taste-skill): reference-led direction and browser review. The installed redesign-existing-projects skill guided a targeted change within the existing stack.
- [Motion for React](https://motion.dev/docs/react-animation): shared layout and entry/exit transitions.
- [React Router](https://reactrouter.com/start/declarative/installation): client navigation.
- [Manrope via Fontsource](https://fontsource.org/fonts/manrope): locally bundled variable type.

## Evidence

Visuals and isolated test artifacts are in `.kapur/final-*.png`, `.kapur/redesign-interaction-checks.json`, and `.kapur/redesign-release-tests/`. The verification suite covers all three existing workflows plus client navigation, help, reduced motion, result focus, and desktop/tablet/phone overflow checks. Visual similarity is reviewed against the references, not claimed as a pixel-diff test against their photographed screens.

## Follow-up refinements

The project snapshot now charts actual baseline/revised model values. Revision analysis shows per-metric deltas and the count of reviewed findings; knowledge shows the current-document count; automation shows retained rows and selected columns. These values are computed from the API responses, not display-only sample statistics. Graphs explicitly distinguish their per-metric scales.

The left rail is fixed from its top inset to 24px above the desktop viewport edge, so long review pages do not shorten it. The navigation header remains available during desktop scrolling. Color separates workflow roles, source versions, review states, and the current primary action. Final validation artifacts for this pass are in `.kapur/analytics-final-tests/`.
