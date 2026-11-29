# Interface craft sources for Kapur

Researched November 28, 2026. This brief supports the user's chosen direction: white and off-white workspaces, rounded cards, slim dark navigation, restrained pastel accents, subtle depth, and crisp sans typography. It addresses interaction and information layout. Font and motion choices are recorded in the [interface design brief](../design/README.md).

The six primary sources below distinguish documented guidance from proposed application decisions. These are design inputs, not a requirement to install Carbon or imitate Linear.

## 1. Let navigation recede

**Documented.** Linear's designers describe making navigation less visually prominent so work content receives attention. Their March 2026 refresh also standardized headers and actions, reduced decorative icon treatments, and softened unnecessary separators. This is a first-party account of their design choices, not a universal benchmark. [Linear: A calmer interface for a product in motion](https://linear.app/now/behind-the-latest-design-refresh).

**Kapur proposal.** Use one persistent, narrow charcoal navigation area with three labeled demo destinations. Keep the page title, example selector, and workspace controls in the same locations across demos. The active destination needs one clear treatment. Avoid a colored badge, icon tile, border, and glow all announcing the same selection. Round the main workspace surfaces and use separators only where they explain grouping.

## 2. Establish one dominant action

**Documented.** Carbon recommends one primary action per page, with lower emphasis for other actions. It distinguishes actions from navigation and recommends consistent button sizes within groups. Its variant taxonomy is specific to Carbon and should not be treated as a universal naming rule. [Carbon: Button guidelines](https://www.carbondesignsystem.com/building-blocks/core/components/button/guidelines).

**Kapur proposal.** The strongest button should name the next meaningful action: **Compare revisions**, **Ask**, or **Run automation**, matching the product specification. Use quiet controls for **View source**, **Download**, and **Reset demo**. The approval and execution steps must remain distinct. Do not present multiple unrelated filled buttons as equal priorities. Since inputs are preloaded examples, do not add decorative upload or integration controls.

## 3. Design the states as carefully as the resting button

**Documented.** NN/g distinguishes enabled, disabled, hover, focus, and pressed states, plus loading feedback. It recommends a recognizable focus outline rather than color change alone and specific labels that explain the action. Visual emphasis and interaction state are separate concepts. [NN/g: Button States: Communicate Interaction](https://www.nngroup.com/articles/button-states-communicate-interaction/).

**Kapur proposal.** Every actionable control needs mouse and keyboard feedback. Preserve a button's dimensions during work. Show a short action-specific progress label only while real work is pending. Explain unavailable execution beside the control, such as “Approve this task before running.” A source link must visibly respond and open the expected source. Do not use hover effects to imply that a noninteractive statistic is clickable.

## 4. Put breathing room around useful information

**Documented.** Carbon advises giving tables enough width to avoid truncation, keeping row and header sizing consistent, and placing search and global actions in a toolbar. Its current sizing guidance uses 40px rows as the default, 48px for spacious interaction, and 64px when two lines need space. [Carbon: Data table guidelines](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines).

**Kapur proposal.** Start comparison and review tables around 48px per single-line row, then inspect them at the target viewport. Use outer margins and clear section spacing for the airy feel. Keep engineering values adjacent to their labels and units. Show a two-line filename or source title where needed rather than truncating every meaningful identifier. Numerical columns should align consistently; tabular numerals are a proposed typography treatment. Avoid converting every value into a separate large card, which would make comparisons harder.

## 5. Disclose extra detail without hiding the proof

**Documented.** NN/g recommends placing frequent, important choices upfront and revealing advanced material on request. The route to secondary detail must be obvious and clearly labeled. More than two disclosure levels tends to make orientation difficult. [NN/g: Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/).

**Kapur proposal.** Each result should already show its conclusion, source title, revision, and key excerpt. Selecting the citation opens a readable source inspector with the relevant passage highlighted. Keep the originating result visible at desktop widths so users can compare evidence and claim. Preserve the selected row and scroll position. Raw JSON and the complete audit trail can sit one step deeper, while the readable task code remains prominent before approval.

## 6. Keep critical information out of incidental popovers

**Documented.** Carbon's disclosure guidance concerns user-triggered popovers. It advises keeping them concise, avoiding nested disclosures, and not hiding information required to complete the task inside them. [Carbon: Disclosures](https://www.carbondesignsystem.com/building-blocks/core/patterns/disclosures).

**Kapur proposal.** Use popovers for filters or small supporting explanations. Use a persistent source inspector for engineering evidence. Keep unsupported-answer status, superseded-version warnings, approval requirements, and execution failures directly visible. A warning must have readable text, not only a pastel tint or tooltip.

## Review the actual screens

The proposals above need visual and behavioral review with the real synthetic content. Check the complete workflow, long titles, pending work, empty results, unsupported answers, keyboard focus, and a narrower viewport. Inspect whether evidence remains readable beside the result, whether the next action is obvious, and whether repeated controls stay in predictable positions. This is the proposed review method, not a claim that the interface has already been verified.
