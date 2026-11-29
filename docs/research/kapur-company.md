# Kapur company context for the three demos

Researched November 28, 2026. This note uses Kapur's public website as primary evidence. Recommendations below are design inferences, not confirmed company requirements. The private discovery brief remains the source for the three proposed workflows.

## Company and relevant work

Kapur & Associates, Inc. is an engineering consultancy serving developers, government entities, and private clients. Its public site identifies Milwaukee as its headquarters and lists offices across Wisconsin, Illinois, Indiana, Pennsylvania, and Florida. Its company history says Ramesh Kapur founded the firm in 1981. [Company homepage](https://www.kapurinc.com/), [company history](https://www.kapurinc.com/about-us/history).

For this project, the most relevant practice areas are civil site development, municipal engineering, stormwater, and GIS. Kapur's site development services explicitly include hydrologic and hydraulic drainage studies, detention and retention, site grading and earthwork, stormwater management plans, quantity and quality modeling, and pipe and channel drainage design. [Site development](https://www.kapurinc.com/site-development).

Its municipal services include storm sewers, stormwater plans, floodplain modeling, watershed studies, GIS databases, interactive mapping, and review of private development submittals. This supports a civil drainage example as a plausible demonstration context. It does not establish the exact review procedure used by a particular Kapur team. [Municipal engineering](https://www.kapurinc.com/municipal).

## Three concrete examples

| Public project | What Kapur reports | Relevance to a synthetic demo |
| --- | --- | --- |
| Greenvale Bio-Retention Basin, Fox Point, 2019–2021 | A stormwater conveyance system and bio-retention facility addressed flooding and added storage and water-quality benefits. Services included drainage analysis, drainage and culvert design, survey, estimates, and construction management. | A fictional basin, its model results, and its narrative report make a coherent document set. |
| Sand Ridge Secure Treatment Center, Mauston, 2025 | A parking and roadway reconstruction addressed underlying drainage problems, including storm sewers, catch basins, and manholes. | A fictional site retrofit gives runoff summaries a recognizable practical purpose. |
| City of Lake Geneva GIS, 2024 | Kapur created workflows to maintain water-monitoring locations, later adding pavement condition layers and other municipal assets. | Structured records, editable fields, linked evidence, and traceable updates fit a real category of work Kapur already performs. |

Sources: [Greenvale](https://www.kapurinc.com/projects/greenvale-bio-retention-basin), [Sand Ridge](https://www.kapurinc.com/projects/sand-ridge-secure-treatment-center), [Lake Geneva GIS](https://www.kapurinc.com/projects/city-of-lake-geneva-gis).

These projects are research examples, not demo datasets. Do not attribute invented measurements or documents to these projects.

## Public evidence about digital workflows

Kapur says its GIS group turns raw project information into interactive maps and tools for office and field use. Its maps can link individual features to plans, as-builts, and record drawings. Listed capabilities include geospatial databases, custom web mapping, data collection and analysis, geoprocessing, and utility mapping. The page also states that client data remains the client's property. [GIS services](https://www.kapurinc.com/gis).

Design inference: a click from an affected basin or data row directly to its source document would fit this published interaction pattern. A searchable table with a source pane is more defensible than assuming the users want a conversation-only interface.

This evidence does not identify an approved AI provider, a supported HydroCAD API, an automation permission model, or the software configuration on an individual engineer's machine.

## Implications for the three demos

Use one fictional civil site project to make the demos feel related. A site retrofit with a drainage basin is a proposed scenario, not a reconstruction of company work. Keep fixture documents explicitly labeled synthetic.

| Demo | Concrete details to make visible | Boundary to preserve |
| --- | --- | --- |
| Change propagation | Project and basin identifiers, source version, scenario or storm event, value and units, old and new values, cited report passage, review decision. | Compare facts deterministically. Do not declare a design safe or compliant. |
| Knowledge retrieval | Document title, revision, effective date, status, section or page, source excerpt, and a clear unsupported-answer state. | The synthetic documents are a demonstration corpus, not Kapur policies or an index of its intranet. |
| Task automation | Named input columns and units, recorded transformations, readable generated code, approval, execution result, downloadable output, and an audit trail. | Automate a bounded summary transformation. Do not claim a screen recorder, hydraulic solver, or control of engineering software. |

For the runoff-summary example, aggregate or reformat supplied synthetic model output. Any engineering calculation would require its own stated assumptions and a separate verification basis. A trustworthy demonstration can show that a summary is reproduced exactly without inventing a new drainage method.

## What public research does not establish

- Kapur's current staff count, AI adoption rate, approved models, or IT architecture.
- The authoritative document source, actual revision convention, or tolerance used in engineering reviews.
- That any of these three ideas has been selected or approved as a company product.
- Permission to use client records, connect to internal systems, or deploy a production service.
- Measured time savings or return on investment.

The website describes company capabilities. It does not verify the internal discovery claims, and its project descriptions are self-reported. Obsolete `/not-using/` routes were excluded from the evidence.
