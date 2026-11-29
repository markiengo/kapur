# Interface design brief

Updated November 28, 2026. This is the design direction for discussion and implementation, not evidence of a rendered interface.

## User direction

Build a modern, corporate engineering workspace with generous white space, intuitive workflows, and careful visual polish. The four supplied references govern the aesthetic. This updates the earlier company-brand proposal: use mostly white and soft neutral surfaces, a restrained dark navigation area, and small purposeful accents. Gold is an optional brand detail, not the main interface color.

Use prepared example files only. Live AI is undecided and does not determine the visual design. All three demos remain independently runnable.

## Reference interpretation

The four original references inform the traits summarized below. The exact fonts and original designers cannot be reliably identified from these images alone.

| Reference | Qualities to carry forward | Adaptation for this app |
| --- | --- | --- |
| 1. Workflow navigation | Dark inset navigation, restrained monochrome palette, layered surfaces, selected-row treatment | Give the four destinations visible labels. Keep text contrast stronger than the subdued reference image. Use shallow depth rather than heavy embossing. |
| 2. White dashboard | Airy white surfaces, deliberate card grouping, dark primary controls, balanced typography | Let documents and useful workflow summaries occupy the large panels. Use color for selection and result states. |
| 3. Activity workspace | Clear separation of navigation, primary work, and supporting detail; soft pastel highlights | Use a broad work area with an adjacent inspector. Maintain generous margins while giving tables enough horizontal space. |
| 4. Blue sidebar | Consistent sidebar, clear active destination, approachable rounded panels | Use blue selectively in navigation/selection. Keep source-reading surfaces opaque and calm. |

## Proposed visual system

These values are our starting design choices, not values extracted from the screenshots. Judge them together in a real rendered screen before finalizing.

| Element | Starting direction |
| --- | --- |
| Typeface | Geist Sans for interface and document text; Geist Mono for generated code and compact technical identifiers |
| Type scale | Page titles 28-32px/600; section titles 18-20px/600; body and controls 14-16px/400-500; metadata 12-13px with sufficient contrast |
| Number treatment | Tabular figures in comparisons; right-aligned numeric columns; consistent units and decimal formatting; no meaning lost through truncation |
| Main canvas | Soft neutral `#F6F7F9`; opaque white panels; dark ink `#18202D`; secondary text `#5C6678` |
| Navigation | Compact dark navy/charcoal area around `#202938`, with clearly labeled Overview, Changes, Knowledge, and Automation destinations |
| Accent | Restrained blue around `#345BB6`; pale blue selected backgrounds; amber for attention, green for successful completion, red for errors |
| Geometry | 18-24px main panel corners, 10-12px controls, pills for compact state/filter chips where appropriate |
| Spacing | 4px base; 8-12px within controls, 16px between related blocks, 24px panel padding, 24-32px between major regions |
| Borders/depth | Quiet 1px separation and shallow shadows for raised/overlay surfaces. Not every block needs a border or a card. |
| Controls | 40-44px normal heights, 44px touch targets where practical, consistent 16-20px icon size and stroke weight |
| Motion | Brief feedback around 120-180ms; inspector transitions around 180-220ms only when helpful. Frequent row navigation stays immediate. Reduced motion removes movement. |

Color choices must pass the contrast criteria in the [product specification](../product/README.md). Pale backgrounds do not justify pale body text. Typeface assets should be served locally once dependencies are installed.

## Composition and navigation

Use one stable navigation system and a generous content canvas. Start with a 192-208px labeled sidebar. The primary work area gets the remaining width. Do not add a second permanent navigation tree unless an actual document workflow needs it.

At 1440px, use about 32px of work-area padding and a main/detail split where appropriate. At 1280px, reduce padding to about 24px and preserve readable document/table width. An inspector can become an overlay at narrower widths, with focus restoration when dismissed. The laptop workflow is the primary target; tablet interactions must remain usable.

The page header gives the demo name, one concrete purpose sentence, and one primary action. Secondary tools remain visually quieter. Avoid duplicate global and local search boxes with unclear scope.

## Screen composition by workflow

### Overview

A concise introduction and three substantial demo entries. Each states what goes in, what the user does, and what comes out. Each has a direct launch action and a small meaningful workflow preview. A simple project context strip establishes that the examples share SYN-001. Every displayed number must come from the actual example or run state.

### Changes

Place the source revision selector/summary and **Compare revisions** near the top. Below, use one broad comparison and findings region with a source inspector beside it. Selecting a finding shows old value, new value, unit, and cited report passage together. Present review actions next to that evidence. Keep the selected finding visible when opening a citation.

Before a run, show the prepared inputs and explain what comparison will do. After a run, use computed counts as compact filters. Distinguish a changed source value from a stale narrative passage and from an uncheckable reference.

### Knowledge

Make the question field and topic suggestions obvious on entry. Show the selected answer as readable content with citations, alongside a compact conversation history that lets the user revisit earlier evidence. Keep the ten-document synthetic library accessible in a secondary panel or tab. Selecting a citation opens a consistent source inspector with title, revision, section, and highlighted passage. Each question is independently checked against sources; conversation history does not imply contextual AI reasoning.

An unsupported answer is an intentional, calm state. An operational failure has a different message and a retry action. Empty, loading, answer, refusal, and error layouts should preserve the question's position.

### Automation

Make **Demonstrate**, **Review**, and **Replay** explicit stages. The first stage prioritizes the input table and recorded steps. The review stage exposes the recipe and readable Python. The replay stage shows the chosen example input, exactly what approval covers, and the run action. The output table and execution receipt appear after a real run.

Code remains accessible without taking over every stage. **Approve this run** and **Run automation** have distinct purposes and states. Changing input clearly revokes the previous approval.

## Component behavior

- Buttons use action-specific labels such as **Compare revisions**, **Ask**, **Record table steps**, and **Approve this run**. Define default, hover, pressed, focused, loading, disabled, and completed behavior.
- Keep one visually dominant action in each active workflow region. Export and reset are secondary. Approval is deliberate and is not triggered by merely navigating a step.
- Loading buttons keep their width and provide immediate feedback. Prevent duplicate submission while preserving a readable explanation of what is happening.
- Rows have a useful click target, visible selection, and keyboard focus. Small icons never become the only way to understand or activate essential actions.
- Tables use consistent row heights, alignment, and separators. The selected row remains identifiable when focus moves to its source.
- Source panels show the actual passage and document identity. Escape closes overlays and restores focus to the trigger. Copy actions confirm success without moving the page.
- Tooltips supplement labels; they do not contain essential workflow instructions.
- Status chips pair color with text. Approval, follow-up, refusal, and success are distinct states.
- Source updates and computation results appear without artificial waiting or theatrical token typing. Layout does not jump when a spinner or status label appears.

## Research informing the details

The references establish the visual style. The following primary sources inform implementation details:

- [Vercel's Geist specimen](https://vercel.com/font) provides a coordinated Sans and Mono family developed around readability and restrained design. Our font selection is a recommendation, not an identification of the reference fonts.
- [Rauno Freiberg's Web Interface Guidelines](https://github.com/raunofreiberg/interfaces) recommend stable font weights during interaction, tabular numbers, meaningful input behavior, and restrained motion for repeated actions. Applied here: aligned result columns, stable control geometry, and immediate keyboard navigation.
- [Emil Kowalski's Good vs Great Animations](https://emilkowal.ski/ui/good-vs-great-animations) explains trigger-aware popovers, easing choices, and when functional displays benefit from immediate updates. Applied here: anchored menus, short feedback, and no decorative animation of engineering values.
- [Rauno's interaction-design essay](https://rauno.me/craft/interaction-design) emphasizes responding to intent and the cost of repeated animation. Applied here: preserve selection/context and keep evidence inspection quick.
- [Rauno's Designing Depth](https://rauno.me/craft/depth) explains how layering communicates relationships and interactivity. Applied here: a subtle distinction between workspace, inspector, and modal; source text remains readable.
- Additional primary-source findings about tables, buttons, and navigation are in [the craft research](../research/interface-craft-sources.md).

X search was attempted, but direct access to the selected post was blocked. Recommendations above rely on the designers' own accessible sites and repository, not third-party summaries of their posts.

## Visual review gate

Before parallel feature implementation, render the shared shell and a representative populated Changes screen. Inspect at 1440x900 and 1280x800. Compare composition, spacing, typography, depth, and color restraint with the supplied references. Check real document excerpts and table values rather than placeholder rectangles.

Review the empty/ready state, populated state, selected source, loading control, error, and keyboard focus. Refine the shared components before other agents reuse them. Keep a screenshot of the accepted baseline and repeat the same checks across Knowledge and Automation.

The user has emphasized visual quality; a functional but visually inconsistent set of three pages does not satisfy the intended outcome.
