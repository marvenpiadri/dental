# Odontogram and periodontal workspace — UX redesign brief

**Status:** Active implementation brief  
**Scope:** Patient clinical chart only. Preserve the clinical engine and stored chart format unless a verified defect requires a data migration.  
**Goal:** Make periodontal charting, per-tooth procedures and orthodontic appliances discoverable, predictable and fast.

## What the current source actually does

This is a source audit, not a feature wishlist.

### Periodontal chart

- The periodontal workspace is one tab inside the dental chart, but the chart previously opened on **Findings**. The periodontogram could therefore appear absent until the user discovered and selected the Periodontal tab.
- `newChart()` initializes all teeth with the default tooth selection, which is `none`.
- `sheetRows()` only includes teeth explicitly marked `tooth-base`, `milktooth` or `implant`. An untouched chart therefore has no rows to measure.
- The periodontogram's six sites are editable only for teeth with a present tooth record; the editor also gates some fields by tooth type.
- Measurements are persisted through the same `ToothEdit` / chart-save path as the rest of the odontogram. The periodontal system is not a separate chart or data store.
- The source includes probing depth (PD), gingival margin/recession (GM), CAL derivation, BOP, suppuration, plaque, furcation, mobility, comparison with prior examinations, and case-level stage/grade/extent suggestions and overrides.

**Diagnosis:** The feature is not simply absent. Its entry point and prerequisite are insufficiently explained: the chart starts with no teeth marked present, and the periodontal sheet consequently has no editable rows. The empty state must explain how to initialise the patient's dentition instead of looking broken.

### Procedures

- The current procedure panel is a form with scope, catalog procedure, date, price, planned/done state and optional drawing into the odontogram.
- It previously auto-selected the first catalog entry. That hides the choice and makes the first action ambiguous.
- It expects teeth to be selected before saving, but the chart's normal tooth click opens the 3D overlay. The two workflows compete for the same click.
- A procedure is saved as a treatment record and can update the chart's plan/status layer when its catalog entry has a drawable chart action.

**Implemented direction:** Procedure selection is now explicit. While the procedure panel is open, clicking a tooth adds/removes it from the procedure selection without opening the 3D overlay. A separate 3D preview action opens the selected tooth when needed. Saving still uses the existing treatment-record and chart transaction.

### Brackets and orthodontics

- The model and renderer already contain the bracket, archwire, elastic ties and molar band geometry; the bracket assets are fetched from `/models/teeth/brackets.json` and `brackets.bin`.
- The renderer reads the per-tooth `orthoAppliance` value. Supported values include `bracket`, `band` and `braces`.
- The toolbar has an arch-wide braces action, while the individual orthodontic controls are buried under the tooth editor's Wear tab. This splits the concept across two places and makes the capability hard to discover.
- Do not remove the existing hardware or reduce orthodontics to a decorative toggle.

**Required UX direction:** Create a clearly named Orthodontics group/tab with per-tooth appliance selection and arch-level actions. Keep single brackets, molar bands and full braces/archwire treatments distinct. Ensure the 3D view shows the selected appliance and that the chart legend/status makes it clear what has been applied.

### 3D workspace appearance

The overlay CSS explicitly used a green-tinted radial background and green-grey text tokens. That is the source of the unwanted green cast.

**Implemented direction:** Replace the green-tinted overlay with a neutral near-black workspace, neutral greys and high-contrast controls. Keep clinical material colours on the tooth itself where they encode meaning; do not recolour the clinical model indiscriminately.

## Target interaction model

### A. Start a clinical chart

1. Open the patient's chart.
2. Land on the Periodontal workspace by default, with the regular Findings and History tabs still available.
3. If no teeth are marked present, show a clear empty state explaining that present teeth must first be identified in the dental chart.
4. Mark natural/deciduous teeth or implants as present using the existing tooth-state controls. Do not silently assume every tooth is present.
5. Once present teeth exist, show the periodontogram and whole-mouth measurement sheet.

### B. Add a procedure to teeth

1. Choose **Add procedure**.
2. Select the procedure explicitly from the clinic's catalogue. Never silently select the first catalogue item.
3. Select the intended teeth directly on the chart. Clicks add/remove teeth from the current selection; they do not unexpectedly open the 3D overlay.
4. Show selected tooth numbers and count in the procedure panel, with a clear empty-selection prompt.
5. Offer an optional 3D preview for a selected tooth. The preview is a verification/inspection tool, not a prerequisite for choosing a procedure.
6. Set date, unit price, planned/done status and drawing behaviour.
7. Save once. Keep the existing confirmation rules when an edit would overwrite a planned finding or erase incompatible clinical data.

Support different procedures on different teeth by repeating this workflow. A single procedure may still apply to multiple teeth where clinically appropriate. Preserve existing quadrant/arch/mouth scopes.

### C. Use the 3D odontogram

- The 3D view should be activated deliberately after a tooth or procedure is selected, rather than being the only place to discover available actions.
- It should show the current clinical state and any selected/planned treatment, including brackets and orthodontic hardware.
- Keep the existing anatomy, implant model, braces, root and crown detail. These are evidence of clinical competence, not decoration.
- Make selected tooth, selected surfaces/roots, current procedure and status legible without turning the side panel into an unstructured list.
- The dentist must always be able to return to the 2D chart without losing the current procedure selection.

## Visual direction

- Neutral near-black 3D canvas; no green cast.
- Neutral greys for panels, dividers and secondary text.
- Use the existing Dontalist accent only for focus, selection and primary actions.
- Clinical status colours remain semantic and consistent with the chart legend.
- Avoid gradients, glow, glass effects, oversized pills and decorative card grids.
- Use clear vertical sections, concise labels, visible selected-tooth count and persistent context.
- Make empty, loading, unavailable-WebGL, read-only and saving states explicit.
- Keyboard support: tab through measurement inputs, Enter advances probing sites, arrow/previous-next tooth navigation, visible focus.

## Clinical and data integrity constraints

- Do not invent periodontal values, diagnoses, stage, grade or extent.
- Keep derived periodontal classification visibly distinguished from clinician overrides.
- CAL remains derived from PD + GM using the existing convention; do not independently store a second CAL value.
- Preserve the six-site structure and current FDI stored numbering; display numbering remains a user preference.
- Keep implant probing distinct from natural-tooth probing where the engine already models implant indices.
- Keep findings (status) and proposed treatment (plan) separate.
- A procedure marked planned must not be represented as completed clinical work.
- Do not duplicate periodontal or procedure data in a new store/table merely to support a redesigned view.
- Preserve chart import/export and FHIR behaviour.

## Acceptance criteria

- A new untouched chart explains why periodontal measurements are unavailable and how to make the chart ready.
- Marking a tooth as natural or implant makes it available in the periodontal views without a page reload.
- PD, GM, BOP, suppuration, plaque and applicable mobility/furcation values can be entered and remain after reload.
- The periodontal summary and historical comparison update from the same chart data.
- Adding a procedure begins with an explicit catalogue choice.
- Selecting teeth while the procedure panel is open does not unexpectedly open the 3D overlay.
- The panel clearly lists selected teeth; save is unavailable until required fields and target teeth/scope are valid.
- 3D preview opens only when requested and returns to the procedure workflow without losing selection.
- Single brackets, molar bands and full braces are discoverable and visibly rendered on the correct teeth.
- 3D canvas is neutral black, not green.
- No clinical engine schema change unless separately justified and tested.
- Add component tests for the empty periodontal state, procedure selection interactions, and bracket visibility. Run unit tests and production build before merge.

## Files to treat as implementation sources

- `src/app/denteus/odontogram/dental-chart.component.ts/html/css`
- `src/app/denteus/odontogram/procedure-panel.component.ts/html/css`
- `src/app/denteus/odontogram/perio-chart.component.ts/html/css`
- `src/app/denteus/odontogram/perio-sheet.component.ts`
- `src/app/denteus/odontogram/perio-editor.component.ts`
- `src/app/denteus/odontogram/tooth-editor.component.ts/html`
- `src/app/denteus/odontogram/tooth-scene.ts`
- `src/app/denteus/odontogram/engine/perio.ts`
- `src/app/denteus/odontogram/engine/edits.ts`
- `src/app/denteus/odontogram/engine/plan.ts`

Read `docs/odontogram-engine.md` for the clinical engine boundaries. This brief supersedes generic grid-first or decorative 3D suggestions for the clinical chart.
