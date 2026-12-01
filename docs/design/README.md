# Interface guide

The current workbench uses an airy neutral canvas, opaque reading surfaces, dark navigation, and restrained peach, mint, lilac, and blue accents to distinguish workflow roles and states. The approved Kapur baseline is the starting quality bar; adapt it to newer references and inspect rendered screens before declaring visual work complete. The [reference-led revision](../history/2026-11-28-reference-redesign.md) records the earlier redesign and its sources.

## System in use

| Part | Current rule |
| --- | --- |
| Type | Locally bundled Manrope Variable for the interface and documents; Geist Mono Variable for code and compact identifiers. Page headings are about 28–32px, section headings 18–20px, body and controls 14–16px, metadata 12–13px. |
| Tokens | Define spacing and type once in `web/style.css`: `--space-1` through `--space-8` are 4–32px; `--text-xs` through `--text-2xl` and line-height tokens cover shared text roles. Feature styles use these tokens where practical. |
| Layout | A persistent desktop navigation rail and visible header links frame one main work area. At narrower widths, preserve direct access to all four destinations and keep wide tables or code within their own scroll regions. |
| Color | Dark text on calm surfaces; accents indicate selected evidence, workflow role, attention, or success. Pair every color state with words or an icon. |
| Motion | Short, purposeful feedback and route transitions. Respect `prefers-reduced-motion`; repeated evidence navigation stays immediate. |

## Workflow hierarchy

- **Overview:** three substantial entry points, each with a concrete purpose and action. The project snapshot charts values from the current example instead of decorative metrics.
- **Changes:** comparison and findings lead; exact source passages and review actions stay close to the selected finding. Show old and new values with units, then separate decision status from whether a report fact is technically resolved.
- **Knowledge:** the question, answer, and citation remain legible together. An unsupported answer is calm and specific; an operational error provides recovery. A source inspector exposes document identity, revision, section, and highlighted evidence.
- **Automation:** recording, recipe review, approval, and execution are distinct stages. The generated Python is inspectable but does not dominate the table workflow. Approval states exactly which input and recipe it covers.

Use one dominant action in the active workflow region. Keep export and reset secondary. Buttons have specific labels; loading, disabled, error, and completed states are visible without layout jumps. Dialogs and source panels restore focus when dismissed. Tooltips supplement labels and never contain essential instructions.

## Review before release

Inspect the actual app at desktop, tablet, and phone widths. Check the ready state, populated results, selected source, warning or error, keyboard focus, and long table or code content. Confirm navigation, CTAs, typography, spacing, contrast, and reduced-motion behavior in the rendered page. Browser tests establish functional coverage; visual judgment requires screenshots or live inspection.

The original four reference images are described in the [research direction](../research/kapur-design-direction.md); detailed interaction research is in [interface craft sources](../research/interface-craft-sources.md). Both are background, while the current UI and this guide describe the implemented design.
