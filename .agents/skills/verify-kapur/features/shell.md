# Workspace shell

Open Overview at `/`. The three workflow cards and Workspace navigation open **Review revisions**, **Find project guidance**, and **Automate a report**. Each destination explains its task; **How it works** opens its steps. Desktop navigation remains available during scrolling. Overview's project snapshot reads the supplied model values through the API.

Run `npm run verify -- verification/shell.spec.ts`. It checks the API, client-side navigation and browser history, help, layouts at 1440×900, 1280×800, 768×1024, and 390×844, reduced-motion behavior, result focus, and the persistent desktop rail. Overview screenshots accompany the run.

Run `npm run verify -- verification/keyboard.spec.ts` for keyboard-only primary workflows. These checks use Tab, Enter, arrow keys, and Escape to compare/review/download a handoff, ask/open a citation, and record/save/load/approve/run/download. They also check source focus restoration. Contrast and visual quality still require rendered review; do not treat these interaction checks as a complete accessibility audit.

For visual review use the control CLI to open each demo, then capture initial, result, and source/detail states. Use the [interface design brief](../../../../docs/design/README.md) as the repository reference before changing the presentation. Passing functional tests does not establish visual quality. Inspect meaningful CTAs, typography, spacing, colors, actual-data visuals, keyboard focus, and contained table/code scrolling in the rendered app.

`verification/development.spec.ts` writes representative trace HTML under each ignored evidence directory and checks that an active question, document lifetime, and navigation stay unchanged. Vite excludes `.kapur/`, `test-results/`, and `playwright-report/` from its watcher so parallel evidence capture does not reload demo sessions.
