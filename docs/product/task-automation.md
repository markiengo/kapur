# Demo 3: Automation

See [shared requirements](README.md) and the [Automation verification guide](../../.agents/skills/verify-kapur/features/automation.md).

## User promise

"Show the app how you prepare this summary once, inspect the automation, then run it on another compatible export."

## Workflow

1. Open **Automation** with synthetic **Export A** loaded. The bundled **10-year proposed runoff summary** already has the four correct steps and a two-row preview.
2. Select **Record table steps** to start from the six source rows, or select the enabled **Add filter** shortcut to start a fresh recording with `scenario = proposed`. Recording captures table actions inside this demo, not desktop activity.
3. Filter `scenario` to `proposed`, filter `storm_event` to `10-year`, keep `basin_id`, `peak_outflow_cfs`, and `storage_volume_ft3`, then sort by `basin_id` ascending.
4. Name the recipe **10-year proposed runoff summary**, then select **Finish recording**.
5. Inspect the ordered steps, versioned JSON recipe, and readable generated Python. Select **Save recipe** to keep the steps in **Your recipe library**.
6. Choose the recipe in **Saved recipe** and select **Load recipe**. Select **Export B** as the **Input export**. Inspect the selected input and regenerated Python.
7. Enter the approver name or initials to enable **Approve this run**. Select it, review the in-page confirmation, then select **Confirm approval** and **Run automation**. The local runner executes the generated Python against the selected input.
8. Inspect the actual output and execution log. Download the summary CSV, recipe, Python, and run receipt. Reset when finished.

**End state:** an approved repeatable transformation has executed on a new input, creating a new output artifact with a traceable execution record. Original files remain unchanged.

## Required features

- Table workspace with a bounded set of recordable operations: equality filters, column selection, and ascending sort.
- Ordered recorded steps and a live preview of the demonstrated transformation.
- Versioned JSON recipe and downloadable, read-only Python generated from supported operations.
- Input selection for another run without recording the task again.
- A named recipe library in browser storage, independent of the current draft and execution history.
- Explicit approval bound to the exact recipe, generated code, and input content.
- Real local Python execution, input validation, visible running/failure/success states, and output artifacts.
- Execution history and downloadable evidence. Source file and output identities remain distinguishable.

## Synthetic input and output contract

Both exports belong to project SYN-001. They are supplied model-output fixtures. The task filters, selects, and sorts their values; it performs no hydraulic calculation and does not sum peak flows.

Export A contains these six rows in the order shown. The initial order deliberately differs from the requested output order.

| basin_id | scenario | storm_event | peak_outflow_cfs | storage_volume_ft3 |
| --- | --- | --- | ---: | ---: |
| B-02 | existing | 10-year | 3.0 | 6000 |
| B-02 | proposed | 10-year | 2.4 | 7200 |
| B-01 | existing | 10-year | 4.5 | 9000 |
| B-01 | proposed | 10-year | 3.8 | 10500 |
| B-02 | proposed | 100-year | 4.8 | 11000 |
| B-01 | proposed | 100-year | 6.2 | 13500 |

The demonstrated recipe must produce:

```csv
basin_id,peak_outflow_cfs,storage_volume_ft3
B-01,3.8,10500
B-02,2.4,7200
```

Export B has the same schema and categories. Its proposed 10-year rows change to B-01 `3.6,10800` and B-02 `2.2,7500`. Other values remain as in A. The unchanged recipe must produce:

```csv
basin_id,peak_outflow_cfs,storage_volume_ft3
B-01,3.6,10800
B-02,2.2,7500
```

Export A's B-01 values agree with the relevant v2 facts in Changes. Export B is a separate run example, not an implicit update to another demo. All numbers are invented fixtures.

CSV downloads use explicit synthetic names, such as `SYN-001_synthetic_runoff_summary_export-B.csv`. The accompanying run receipt identifies the same filename and synthetic provenance. Recipe JSON, generated Python, and receipts include synthetic provenance in their content without changing the CSV column schema.

## Approval and execution contract

A run approval identifies the recipe version/fingerprint, generated code fingerprint, and exact input content fingerprint. A filename alone is insufficient. Changing any of these requires new approval. Starting a run consumes its approval; rerunning requires approval again.

The Python viewer is read-only. A user edits the automation through supported table/recipe operations, which regenerate the script and invalidate approval. The runner accepts only approved scripts generated from the supported recipe schema. An arbitrary Python upload or edited code payload is outside scope and is rejected.

Each execution owns its own output directory. Preview data cannot substitute for executed output. A failure must not expose an earlier run's output as a new success.

## Local recipe library

The library holds up to 12 named recipes in this browser. Each record contains an ID, name, ordered steps, and update time. Names contain at most 80 characters. Recipes contain at most 16 supported steps. The serialized library cannot exceed 65,536 characters. Saved records contain no input choice, generated code, fingerprints, or approval token.

**Save recipe** stores the finished, validated draft. Names match without case differences or repeated spaces. An existing name changes the action to **Update saved recipe** and explains that the saved steps will be replaced. Enter a different name to save a separate copy. Editing the draft does not update the saved recipe until this action is selected.

**Load recipe** restores the saved name and ordered steps into review. It preserves the selected export, regenerates Python through the local API, clears the active output selection, and always clears approval. Previous runs remain available in **Run**. Loading the same recipe again also requires fresh approval.

Reload restores the last draft, input choice, selected historical run, and recipe library. It never restores approval. **Reset demo and erase run history** opens an in-page warning before starting a fresh run session on Export A. Confirming hides the previous session's runs from this page, clears the approver name, and restores the bundled four-step example while preserving named recipes and previously downloaded files. Canceling reset preserves the name and run. New approvals require an **Approver name or initials** field and an in-page confirmation with explicit cancel and confirm buttons. The entered approver is recorded with the one-time approval and in the run receipt. No native browser approval dialog is used. Library contents are local to the browser and do not sync between devices. Download recipe JSON to keep an independent copy.

Malformed JSON, unsupported versions, invalid operations, duplicate columns, operations on removed columns, and approval fields cannot become loaded recipes. Valid entries in a partially damaged library remain available. Oversized libraries are rejected; excess entries are ignored after the first 12. A recovery notice explains the condition. A failed storage write reports the failure and leaves the current draft available for download.

## Acceptance criteria

| ID | Given / when | Pass condition |
| --- | --- | --- |
| TA-01 | Open Automation with Export A. | The bundled four-step recipe previews the exact two-row summary; the six source rows remain available through **View source rows**, with visible column names/units and a synthetic-data label. |
| TA-02 | Record the two filters, column selection, and sort. | The ordered step list records all four operations and the preview becomes the exact two-row A result. Different recorded choices produce the corresponding different recipe. |
| TA-03 | Finish recording and inspect JSON and Python. | Both encode the demonstrated operations, selected columns, and ordering. The Python is readable and downloadable, with no hidden hydraulic calculations. |
| TA-04 | Select Export B with the saved recipe. | The recipe is unchanged, the selected input visibly changes, and a fresh approval is required without repeating the demonstration. |
| TA-05 | Request execution without valid approval through either UI or runner endpoint. | Execution is rejected. No Python process for the task, output artifact, or successful-run event is created. A blocked-request log is permitted. |
| TA-06 | Change the recipe, generated code, or input after approval, including changing input bytes under the same filename. | Approval is invalidated. An altered or arbitrary code payload is rejected. Execution requires a valid newly generated and approved run. |
| TA-07 | Approve and run A, then separately approve and run B. | Generated Python actually executes. Output columns, row order, and values match the literal expected results above. The displayed result and downloaded CSV match the executed artifact. |
| TA-08 | Inspect a completed run receipt. | It identifies the run, recipe version, input/code fingerprints, approval event, start/end states and times, input/output row counts, exit result, and output artifacts. Records survive reload. |
| TA-09 | Validate an input with a missing required column or invalid numeric value, or a recipe with an unsupported operation. | A precise error identifies the invalid item. Approval and execution remain unavailable until corrected. |
| TA-10 | Run a valid input containing no matching rows after approval. | Execution completes with an explicit zero-row result and header-only CSV. No sample rows are fabricated. |
| TA-11 | Trigger a runner failure or duplicate execution request. | Failures retain diagnostic logs without a completed-output link. Repeated execution for the same approved run starts at most one job; another run needs fresh approval. Sources remain unchanged. |
| TA-12 | Reset after a successful or failed run and then clean up verification processes. | The initial draft returns on Export A. Named recipes and downloaded proof survive. Cleanup removes only owned scratch state/processes, and source file fingerprints are unchanged. |
| TA-13 | Record and save separate 10-year and 100-year recipes, then reload. | Both named recipes remain available, and loading either restores its exact ordered steps and regenerates matching Python. The last draft also survives reload. |
| TA-14 | Approve a recipe, then load the same or another saved recipe. | The recipe opens in review with no active approval. A fresh approval executes the loaded recipe on the selected export. Its CSV and receipt match that recipe and input. |
| TA-15 | Save with an existing name, corrupt local storage, or reach the library limit. | Existing names require the explicit update action. Invalid entries never execute. Valid entries remain usable. Storage errors and the 12-recipe limit are explained without false save confirmation. |

## Evidence

Keep the recorded recipe, generated Python, both inputs and literal expected outputs, actual output CSVs, approval rejection cases, receipts, and browser evidence from recording through approval and running. Include a proof that a recipe loaded from the library executed on Export B. The shared UI criteria also apply.

## Excluded from this build

Operating-system screen recording, arbitrary code editing/execution, ArcGIS or CAD control, live HydroCAD access, new runoff computations, scheduled runs, unattended approvals, and source-document overwrites.

Deterministic code generation from supported actions is sufficient for this workflow. Optional AI suggestions or explanations must be labeled separately from the executed recipe.
