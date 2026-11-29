# Three-demo build specification

Status: local demo implementation. The workflow specifications below describe the acceptance targets. Recorded browser and API evidence is available through [verify-kapur](../../.agents/skills/verify-kapur/SKILL.md).

## Product goal

One repository and one local web app demonstrate three distinct engineering workflows. Each demo runs independently with synthetic inputs and produces inspectable results. The showcase helps Kapur's engineers evaluate the ideas before selecting a pilot.

The prototype scope is described below. [Company research](../research/kapur-company.md) supplies public context. [Design research](../research/kapur-design-direction.md) records the proposed visual direction. The user has chosen a single app and emphasized UI quality.

The fixture names, sample values, UI labels, and acceptance cases below are proposed implementation decisions. They are not Kapur policies, engineering standards, or company-approved requirements.

The [working technology stack](../architecture/stack.md) specifies React, TypeScript, Vite, FastAPI, SQLite, and Playwright. It keeps the application AI provider undecided while giving every workflow an observable local verification path.

## Latest user decisions

- Prepared synthetic examples only. User uploads are excluded, including CSV/JSON upload controls. Controlled fixture variations remain part of verification.
- The four supplied UI references guide the visual direction. The desired experience is modern, spacious, corporate, and polished. See the [reference-based design brief](../design/README.md).
- Live AI remains undecided. Provider selection and SSE/token streaming are not prerequisites for the UI work. If live answering is selected, a normal request with explicit loading and error states is sufficient for the initial scope.

## Three visibly different workflows

| Demo | Question it answers | Inputs | User action | Output |
| --- | --- | --- | --- | --- |
| [1. Changes](change-propagation.md) | What became outdated when this model changed? | Two synthetic model-output revisions and a narrative report | Compare, inspect cited flags, and record review decisions | A deterministic change list, affected passages, and review history |
| [2. Knowledge](knowledge-retrieval.md) | What do the current documents actually support? | Ten synthetic documents and typed questions | Ask, revisit answers, and open citations | Supported answers or refusals, with exact source passages and versions |
| [3. Automation](task-automation.md) | Can I repeat this demonstrated task after checking its logic? | Synthetic runoff-result CSV and recorded UI operations | Demonstrate, inspect Python, approve, and replay | A new summary artifact and execution history |

Demo 1 flags existing report content without changing it. Demo 2 reads a separate procedure corpus. Demo 3 creates a new summary file without overwriting either demo's source documents. No demo requires completing another.

## Shared scenario and navigation

The fictional project is **Cedar Creek Site Improvements**, identifier **SYN-001**. It has a drainage basin and supplied model results. All names, measurements, procedures, and documents are synthetic.

The proposed routes are `/`, `/changes`, `/knowledge`, and `/automation`. The overview explains each demo in one sentence and provides a direct launch action. Every demo shows its own input, action, and output, plus its current workflow step. A persistent synthetic-data label identifies the demonstration context.

Each demo opens with a ready-to-run sample. A reset restores that demo's initial state. Reloading a page preserves completed review decisions and execution records until reset. No accounts or company-system access are required.

## Shared features

- Common navigation, typography, spacing, buttons, source viewer, status treatment, and evidence download conventions.
- Visible document identities, revision labels, units, and source locations wherever those are relevant.
- Separate actions for loading examples, running a workflow, inspecting results, and resetting.
- Honest loading, empty, error, unsupported, pending approval, and success states.
- Downloadable evidence with input identities, run identity, action history, and results. Downloads contain only the relevant synthetic demo data.
- Source browsing remains accessible while a reviewer works through results.

## Shared acceptance criteria

| ID | Pass condition |
| --- | --- |
| APP-01 | From the overview, each demo opens in one navigation action with its sample available. The header explains the demo's input, action, and output without requiring external instructions. |
| APP-02 | Each demo completes from a clean app state without running another demo, changing source code, or manually seeding data. |
| APP-03 | Every workflow processes its supplied inputs at runtime. Tests change input content and confirm the relevant result changes. A fixed presentation of canned results does not pass. |
| APP-04 | All sample documents and exported artifacts identify themselves as synthetic. Plain CSV exports use a filename containing `SYN-001_synthetic` and an accompanying synthetic-labeled run receipt; other exports include the label in their content. No result claims engineering certification, company policy authority, a real integration, or measured ROI. |
| APP-05 | At 1280x800 and 1440x900 viewports, core controls and results remain usable with no horizontal page overflow or clipped dialogs. Any horizontally scrollable code or table region is contained and discoverable. |
| APP-06 | A user can complete the primary actions with the keyboard. Controls have accessible names, visible focus, and status indicators that do not rely only on color. Normal text meets 4.5:1 contrast; large text and essential control boundaries meet 3:1. |
| APP-07 | An invalid input or failed operation gives a specific explanation and a recovery action. It never displays a success result from a previous run as if the current run succeeded. |
| APP-08 | Review decisions and completed run records survive a page reload. Reset clears only the selected demo's working state and restores its sample. Previously downloaded proof artifacts remain intact. |
| APP-09 | Evidence exported from a completed workflow identifies the exact inputs or revisions, actions, results, and relevant source locations. An independent check can reproduce deterministic outputs from those inputs. |
| APP-10 | Browser verification exercises each complete workflow and its critical failure paths. Screenshots capture consequential actions and resulting states. A short recorded demonstration confirms each seeded workflow can be explained and completed within five minutes. This is a demo usability target, not a latency guarantee. |

## Scope limits

No authentication system, enterprise deployment, production integrations, confidential data, user file uploads, arbitrary PDF or CAD parsing, generic desktop recorder, or automatic editing of engineering deliverables is required for this build. Known structured fixtures and rendered document passages are sufficient if the parsing, comparison, retrieval, approval, and execution actually operate on the inputs.

The automation processes supplied result values. It does not simulate hydrology or decide whether a design is compliant.

## AI behavior and unresolved provider choice

Deterministic computation owns numeric comparisons, source version selection, approvals, and replay results. An LLM can explain changes or synthesize cited answers. The runtime AI provider and credentials remain an implementation choice to settle before connecting live generation.

An extractive answer assembled from retrieved passages must be labeled as such. A failed or unconfigured model must not silently return a canned answer presented as live generation. A ranked list of search results alone does not satisfy the Knowledge answer workflow. Record the selected answering mode before implementation and report it accurately in the completed demo; both modes must satisfy the same answer, citation, and refusal criteria. Coding-agent model preferences in pstack do not configure the app's AI provider.

## Definition of done

All APP, CP, KR, and TA criteria are implemented and verified against the local running app. The ten Knowledge evaluation questions meet their expected outcomes. Verification includes independent expected results, negative cases, browser evidence, and exported artifacts that remain after cleanup.

Build the project-local verification skill immediately after the minimal app shell can run. It documents launch, doctor, drive, evidence, and cleanup. Extend its feature map with each workflow. By completion, a fresh session can start the app and follow all three demos without reconstructing undocumented setup.

The verification suite records the browser journeys and API results. Inspect its evidence to assess coverage of the individual acceptance criteria.
