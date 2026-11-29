# Kapur demo design research

Research date: November 28, 2026. Discussion-stage recommendations, not an approved design specification.

The user subsequently supplied four visual references and selected prepared example files only. The [new interface design brief](../design/README.md) takes precedence for typography, palette, composition, and component behavior. The public company observations below remain background evidence.

## Established project direction

The user selected one repository and one local web app containing three complete demos. UI quality is a core deliverable. The three demos are change propagation, knowledge retrieval, and a constrained task automation workflow. All inputs are synthetic. The next step is discussion and design framing, before implementation.

Public company pages provide background, not approval of any prototype or integration.

## Public brand observations

The [Kapur homepage](https://www.kapurinc.com/) was visually inspected in a browser. It uses a navy wordmark and controls, gold accents, white backgrounds, large bold headings, and infrastructure photography. The current header contains an anniversary logo with a green accent. The rendered headings and main hero link use Overpass, confirmed through read-only computed styles. This is an observation of the website, not an official brand standards document.

The homepage emphasizes attention to detail, collaboration, and practical engineering outcomes. Its prominent photographs show engineering projects and people rather than AI imagery.

## Domain implications

- [Municipal services](https://www.kapurinc.com/municipal) and [site development](https://www.kapurinc.com/site-development) support a synthetic site/drainage project as a recognizable scenario. This does not establish Kapur's internal templates, formulas, or approval process.
- [GIS services](https://www.kapurinc.com/gis) describe linking as-builts, plans, and record drawings to individual features. Inference: opening a precise source from a flagged value is more relevant to this audience than displaying an unexplained answer.
- The [Greenvale bio-retention project](https://www.kapurinc.com/projects/greenvale-bio-retention-basin) is a public example of stormwater conveyance, storage, drainage analysis, and construction-related deliverables. Do not reuse its name or numerical values as synthetic demo results.

## Proposed interface direction

Use a calm engineering workspace: light document canvases, navy navigation and primary actions, restrained gold accents, clear data tables, aligned numeric values and units, strong typography, and visible source/version labels. Source inspection and review state should be accessible from the result itself.

Retain Kapur's recognizable visual cues while identifying the app as a student prototype lab. Treat source images as research references unless separately selected for use. Avoid implying that the app is a deployed Kapur product.

One shared shell can support three distinct work areas:

| Demo | Main working area | Supporting detail |
| --- | --- | --- |
| Change propagation | Before/after values and an affected-passage review queue | Exact source passage, version, units, reason for flag, reviewer decision |
| Knowledge retrieval | Search/question, supported answer, and cited passages | Document version, superseded status, direct source viewer, unsupported-answer state |
| Task automation | Demonstrated steps, readable generated Python, explicit approval, replay | Input/output artifacts and a chronological execution log |

## Shared demonstration story

Proposal: use one clearly fictional site-improvement project across the demonstrations, while allowing each demo to reset and run independently. A revised model produces a stale report value; a question reveals the relevant synthetic procedure; an approved replay produces a repeatable summary. The story should not introduce dependencies that prevent any demo from being shown alone.

## UI acceptance criteria to carry into framing

- A presenter can enter any demo immediately with loaded synthetic examples.
- A reviewer can identify what happened, where the evidence came from, and what requires a human decision.
- Source citations open the actual referenced passage and expose its document version.
- Numeric comparisons preserve units and visibly distinguish changes from unchanged values.
- Empty, unsupported, error, pending approval, success, and rejected states are intentional and readable.
- Keyboard navigation, contrast, focus visibility, and a typical laptop viewport work throughout the core journeys.
- A reset restores an understandable initial state without erasing exported evidence.
- No invented time-saved counters, engineering certifications, or live integration indicators.

## Open choices

Detailed layout and branding remain proposals for discussion. The AI provider and credential route are not selected. Any eventual fallback must be labeled accurately; deterministic fixtures must not be presented as live model output. The model mapping in pstack controls coding agents, not the AI service used by the application.
