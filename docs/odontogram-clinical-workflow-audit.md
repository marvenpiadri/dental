# Odontogram and Periodontal UX — Clinical Workflow Audit & Implementation Brief

**Status:** implementation brief for Claude  
**Scope:** patient clinical chart, odontogram, procedure recording, orthodontic appliances/brackets, 3D tooth inspection, and periodontal charting.  
**Repository baseline audited:** `main` at `4ad4a9aa53e634adbfcd8837f1abe4f7da35f3d8`.  
**Important:** this is a specification only. Do not treat previous experimental UI changes on another branch as approved implementation.

---

## 1. Objective

Rework the clinical chart experience so a dentist can understand what to do without discovering the workflow by trial and error.

The odontogram must feel like a deliberate clinical instrument, not a collection of tabs, dropdowns and visual effects. It must make three different activities clear:

1. **Record clinical findings** — what is currently observed on a tooth.
2. **Plan or record a procedure** — what intervention is intended or has been performed, on which tooth or group of teeth.
3. **Inspect anatomy in 3D** — a deeper visual inspection of the same clinical record.

These activities are related, but they are not interchangeable. Do not merge clinical findings and treatment procedures into one generic action.

The periodontal chart is a first-class clinical workspace that shares the patient's chart data. It must be visibly accessible and genuinely usable, not hidden behind a secondary tab or represented by a static visualization.

The 3D tooth and arch visualizations—including the orthodontic brackets, archwire, ties and molar bands already designed—are important evidence of Dontalist's clinical depth. Preserve them and make them useful in the workflow.

## 2. Current implementation audit

The following observations are based on the source code on the audited baseline. They are not assumptions about how a dentist should diagnose or treat a patient.

### 2.1 Odontogram entry and selection

Relevant files:

- `src/app/denteus/odontogram/dental-chart.component.ts`
- `src/app/denteus/odontogram/dental-chart.component.html`
- `src/app/denteus/odontogram/engine/chart.ts`
- `src/app/denteus/odontogram/engine/edits.ts`
- `src/app/denteus/odontogram/engine/plan.ts`

Current behaviour:

- The chart is displayed as two arches in 2D.
- A normal tooth click selects the tooth **and immediately opens the 3D overlay**.
- Ctrl/Cmd/Shift-click builds a multi-tooth selection without opening the overlay.
- The 3D overlay contains the 3D tooth, surface selection, a tooth editor and history/files.
- The editor is tabbed into surfaces, tooth, endodontics, wear, plan and history.
- The chart has separate `status` and `plan` modes.
- `status` represents current findings; `plan` represents proposed tooth state. These are separate maps in the engine and must remain separate.
- The existing toolbar has a generic Add procedure action, arch selection, numbering, undo/redo, edentulous and a bulk braces selector.
- The right-side tabs are Periodontal, Findings and History. The initial tab is currently Findings, so periodontal charting is not the first thing a user sees.
- The existing 3D overlay is not merely decorative: it reads the chart record and lets the user inspect/select anatomical areas.

UX problem: a dentist cannot reliably distinguish selecting a tooth from opening a deeper 3D inspection. A normal click currently performs both actions.

### 2.2 Procedure composer

Relevant files:

- `src/app/denteus/odontogram/procedure-panel.component.ts`
- `src/app/denteus/odontogram/procedure-panel.component.html`
- `src/app/denteus/patients/procedure-record.ts`
- `src/app/denteus/patients/procedure-chart.ts`

Current behaviour:

- The procedure panel supports scope values: individual teeth, quadrant, upper arch, lower arch, whole mouth and no tooth.
- It has a procedure selector, date, price, planned/done status and a draw-to-chart option for procedures with a `PROCEDURE_CHART` mapping.
- Individual-tooth scope creates one `TreatmentItem` per selected tooth.
- Quadrant/arch/mouth scopes create a scope-level record.
- The chart is saved together with the procedure through `DentalStore.recordProcedure()`.
- Some built-in procedures have a chart mapping (currently crown, extraction, implant and root canal). Procedures without a mapping are not automatically drawn; some require manual charting.
- The component constructor currently selects the first catalog item automatically. This is a poor default because it silently chooses a clinical procedure before the dentist has made a choice.
- When scope changes to a quadrant/arch/mouth, the panel highlights the corresponding teeth. Individual-tooth scope relies on the current selection.
- The price field is described as price-each for individual teeth and total price for broader scopes.

UX problem: the current panel exposes fields but does not guide the dentist through a clear sequence. The dentist is expected to understand scope, selection, procedure-to-chart mapping and the meaning of the draw toggle without enough context.

### 2.3 Orthodontics and brackets

Relevant files:

- `src/app/denteus/odontogram/tooth-editor.component.ts`
- `src/app/denteus/odontogram/tooth-editor.component.html`
- `src/app/denteus/odontogram/dental-chart.component.ts`
- `src/app/denteus/odontogram/dental-chart.component.html`
- `src/app/denteus/odontogram/tooth-scene.ts`
- `src/app/denteus/odontogram/engine/vendor/state/payload.ts`

Current behaviour:

- The tooth record has orthodontic fields including `orthoAppliance`, `orthoDrift`, `orthoVertical` and `orthoRotation`.
- The tooth editor exposes orthodontic fields under the existing Wear tab.
- The chart toolbar has a bulk braces action for upper arch, lower arch, both arches or removal.
- The 3D renderer already contains bracket, archwire, tie and molar-band geometry.
- The renderer derives its appearance from the tooth's chart state; the 3D model is not the clinical data store.

UX problem: orthodontic controls are not discoverable as a coherent clinical workflow. The bulk braces action is separated from the per-tooth editor. Do not conclude that brackets are absent merely because the current controls are hard to find.

Before implementation, inspect the exact valid values in `VALID_ORTHO_APPLIANCE` and the renderer's conditions. Do not invent unsupported appliance types or new clinical states.

### 2.4 Periodontal chart

Relevant files:

- `src/app/denteus/odontogram/perio-chart.component.ts`
- `src/app/denteus/odontogram/perio-chart.component.html`
- `src/app/denteus/odontogram/perio-sheet.component.ts`
- `src/app/denteus/odontogram/perio-editor.component.ts`
- `src/app/denteus/odontogram/perio-viz.ts`
- `src/app/denteus/odontogram/engine/perio.ts`
- `src/app/denteus/odontogram/dental-chart.component.html`

Current behaviour visible in source:

- Periodontal charting uses the same patient's chart and the same tooth numbering/order as the odontogram.
- The visual chart supports six probing sites per tooth and layers for depth, recession, bleeding, plaque, furcation, mobility and bone.
- The whole-mouth sheet currently offers PD, recession/GM and BOP entry modes.
- The chart supports selecting a tooth/site and navigating between teeth; Enter in probing inputs advances through sites and then to the next tooth.
- Periodontal edits are emitted as the same `ToothEdit` format and are committed through the chart component. The periodontal visualization itself stores no separate clinical record.
- The periodontal tab is currently one of the right-side tabs, but the component initially opens on Findings.

This means the periodontal UI is not simply absent. However, source inspection alone does **not** prove that the complete workflow is functional in the browser. Claude must run an interaction audit before deciding which individual controls are broken.

Potential discoverability issue: the user can open the chart and see Findings first, while the periodontal workspace is hidden in a different tab. The dentist may reasonably conclude that periodontal charting is missing or inactive.

### 2.5 3D visual style

The 3D tooth renderer and the chart editor are separate concerns. The requested visual direction is:

- Use a neutral **black/dark 3D inspection workspace**.
- Remove the unexplained green-tinted background or green wash.
- Keep meaningful clinical overlays and the actual material/condition colours on the tooth.
- Do not recolour every clinical state black or remove its visual distinction.
- Keep controls legible and consistent with Dontalist's monochrome UI.
- Preserve the existing 3D tooth geometry and orthodontic hardware.

Do not change the entire application theme as part of this task.

---

## 3. Recommended interaction model

### 3.1 The odontogram should open in a clear 2D charting workspace

The 2D arch chart is the primary overview and the place where the dentist selects targets.

A normal click on a tooth should **select the tooth only**. It must not automatically open a 3D modal.

When a tooth is selected, show its number and a clear selected state. Make the next actions visible:

- Edit clinical findings.
- Add a procedure.
- Inspect this tooth in 3D.
- Open its history/files where relevant.

The 3D view must be an explicit action, for example **Inspect in 3D**. It may open a focused overlay or side-by-side inspection panel, but the dentist must understand that they are entering a deeper inspection view.

Keep keyboard modifiers for multi-selection if they remain useful, but do not make modifier-click the only way to select several teeth. Provide visible actions for selecting a quadrant, arch or a custom group.

### 3.2 Separate charting from treatment procedures

The interface must clearly distinguish:

**Chart findings**
- Tooth presence/state.
- Surface findings and caries.
- Existing restorations/materials.
- Pulp, endodontic and apical findings.
- Tooth-level conditions and notes.
- Orthodontic appliance state.
- Other supported fields already represented by the chart engine.

**Treatment procedures**
- A procedure planned for a tooth or group.
- A procedure recorded as completed.
- Date, price and status.
- Any supported chart representation associated with that procedure.

Do not turn every chart finding into a treatment procedure. Do not make the dentist add a billing/procedure item merely to record an observed condition.

Do not automatically mark a procedure completed because a chart state changes. Do not automatically diagnose from a visual mark. Keep the distinction between observed, suggested, confirmed, planned and completed states already present in the data model.

### 3.3 Procedure-first workflow

The Add procedure action should start a guided procedure workflow. It should not open a panel with an arbitrary first catalogue item already selected.

Recommended sequence:

**Step 1 — Choose the procedure**

- Show the available clinic procedure catalogue.
- Start with no procedure selected.
- Make the dentist explicitly choose an item.
- If the catalogue is empty, show a useful empty state and a route to configure the clinic's procedure catalogue; do not show a blank form.
- Search/filter may be added if it improves use of a large catalogue, but do not invent a second catalogue.

**Step 2 — Choose the target**

Offer clear target options:
- One tooth.
- Several individually selected teeth.
- Quadrant.
- Upper arch.
- Lower arch.
- Whole mouth.
- No tooth / non-tooth procedure, only where appropriate.

For individual teeth, the dentist must select the target tooth/teeth on the 2D odontogram. Display the selected tooth numbers as a persistent summary and make it easy to remove one tooth without restarting the workflow.

For quadrant/arch/mouth scope, visually highlight the exact affected teeth and show the count. The dentist must be able to review the target before saving.

Do not silently infer the target from whichever tooth happened to be selected earlier. Make the selection explicit and visible.

**Step 3 — Configure the procedure**

Show only fields relevant to the chosen procedure and scope. Reuse the current clinic catalogue and existing data model where possible.

- Date.
- Planned or completed status.
- Price per tooth versus total price, clearly labelled.
- Any procedure-specific parameters already supported.
- Whether the procedure should also update the odontogram, only when a valid mapping exists.

If a procedure has no safe chart mapping, explain that the clinical chart needs to be updated separately. Do not silently apply a generic or guessed edit.

**Step 4 — Review**

Before saving, show a compact review:
- Procedure name.
- Target tooth numbers or scope.
- Quantity.
- Price calculation.
- Date.
- Planned/completed state.
- Chart effect, if any.

The dentist should be able to go back and change the procedure or target without losing the rest of the draft.

**Step 5 — Save**

- Persist the procedure and any linked chart change together using the existing store/API flow.
- Show a clear success state only after the server confirms the save.
- On failure, preserve the draft and selection so the dentist can retry.
- Prevent duplicate submissions while saving.

### 3.4 Multiple procedures in one clinical session

A dentist may need to plan different procedures for different teeth during the same visit.

The workflow should support adding another procedure without forcing the dentist to close and reopen the entire chart:

1. Add procedure A to tooth 16.
2. Add procedure B to teeth 14 and 15.
3. Add procedure C to a quadrant or arch if the catalogue item supports that scope.
4. Review the complete list of planned/completed procedures for this encounter.

Keep each procedure-tooth association explicit. If a single procedure applies to several individual teeth, preserve the existing one-record-per-tooth behaviour or an equivalent clearly linked representation. Do not lose the relationship between items created in the same action.

The dentist must be able to edit or remove an unsaved draft item before final submission. Editing already persisted clinical history must follow the existing audit/history rules, not silently overwrite it.

### 3.5 Procedure-to-chart synchronization

The existing `PROCEDURE_CHART` map is a deliberately limited mapping. Preserve that safety boundary.

- Only apply a chart edit when the selected procedure has an explicit, valid mapping.
- Show the dentist what chart state will be changed before saving.
- Keep planned procedures in the plan layer and completed procedures in the appropriate current/status layer, consistent with the existing engine.
- Do not invent mappings for fillings, extractions, implants, root canals or any other procedure beyond what the code and dentist-approved rules support.
- Do not assume every procedure has a one-to-one visual representation.
- If a procedure needs tooth surfaces or other clinical detail, let the dentist enter those details through the chart editor instead of guessing.

### 3.6 Explicit 3D inspection

The 3D view should be a powerful optional inspection mode, not a mandatory step in every charting action.

Provide an explicit action from the selected tooth and from the tooth detail editor.

In 3D:
- Preserve orbit/rotation and explode controls.
- Preserve anatomical surface/root selection.
- Preserve the connection between selected 3D areas and the same tooth record.
- Preserve the current chart-derived condition/restoration rendering.
- Make it clear which tooth is being inspected.
- Provide a clear close/back action that returns to the same selection and does not discard edits.
- Avoid opening 3D automatically when the dentist is simply selecting a tooth or building a multi-tooth procedure target.

If WebGL or the mesh library is unavailable, keep a useful 2D fallback and explain the limitation. Never make the entire odontogram unusable because 3D could not load.

---

## 4. Orthodontics and brackets must be a first-class workflow

The existing bracket/archwire/molar-band 3D design must not disappear.

Create a discoverable **Orthodontics** action or mode rather than hiding orthodontic controls inside a generic Wear tab.

The dentist should be able to:

1. Enter orthodontic charting mode.
2. Choose the relevant supported appliance/state from the existing valid values.
3. Select the tooth or teeth to which it applies, or choose a supported arch-wide action.
4. Review exactly which teeth will receive the appliance state.
5. Apply or remove the state.
6. Inspect the result in the 3D arch/tooth visualization.

Important implementation constraints:

- Inspect and reuse `VALID_ORTHO_APPLIANCE`, `orthoDrift`, `orthoVertical` and `orthoRotation` from the existing engine.
- Preserve the existing bracket, tie, archwire and molar-band geometry in the renderer.
- Preserve the existing bulk upper/lower/both-arch braces capability, but make its scope and effect obvious.
- Support individual tooth state where the existing model permits it.
- Do not assume every bracket detail has an independent persisted field. If the model only stores an appliance state, do not fake independent bracket positioning or invent new persisted properties.
- Do not replace clinical chart state with a purely visual 3D toggle. The 3D view must continue to derive from the saved chart.
- A bracket visualization must correspond to the actual tooth's orthodontic state. No detached decorative braces demo.

The UI must explain the difference between an arch-wide braces action and an individual tooth's appliance state.

---

## 5. Periodontal workspace: functional audit and UX requirements

Do not assume the periodontal chart is non-functional just because it is hard to find. Audit every interaction in a running browser and record what actually works.

The periodontal workspace must be accessible as a clear first-class clinical mode or tab. It should not be hidden behind Findings by default without an obvious entry point.

### Required audit

Verify the following against a real patient chart with present teeth and a separate chart with missing teeth/implants:

- Periodontal view opens and displays the correct FDI tooth order and numbering.
- Buccal and lingual surfaces switch correctly.
- All six sites (MB, B, DB, ML, L, DL) are represented and map to the correct tooth/site.
- Selecting a site in the chart synchronizes the whole-mouth sheet and detail editor.
- Enter/keyboard navigation advances through probing inputs in the expected order.
- PD values can be entered, cleared and saved.
- GM/recession values can be entered and saved without changing PD.
- BOP can be toggled and saved.
- Suppuration can be entered wherever supported by the existing UI/model.
- Plaque, furcation and mobility layers display the correct data and are editable wherever the existing UI/model supports them.
- Bone layer reflects actual supported data; do not imply that a visual estimate is a measured clinical value.
- Implants and missing teeth are handled correctly.
- A blank/missing tooth is not accidentally treated as a present tooth for probing.
- Existing periodontal values remain after switching tabs, changing patients, reloading and reopening the chart.
- Undo/redo behaves consistently with the rest of the chart.
- Read-only/history mode cannot accidentally edit data.
- Comparison with a previous examination displays meaningful changes.
- Empty state explains how to begin and why no rows/teeth are shown.

### UX requirements

- Make the current tooth and site obvious.
- Keep the six-site probing structure legible.
- Use the same tooth numbering and selection state as the odontogram.
- Make units and field meaning clear (PD versus GM/recession).
- Distinguish unmeasured/blank from a measured zero. Do not silently convert an empty field into zero.
- Avoid hiding the actual input workflow behind a decorative chart.
- Keep whole-mouth sheet entry and visual periodontogram synchronized.
- Do not create a second periodontal database or duplicate periodontal values. The existing patient chart is the source of truth.

Do not add new clinical metrics or diagnostic rules without an explicit clinical requirement. This task is about making the existing supported data understandable, editable and reliable.

---

## 6. Visual and interaction design

The requested direction is a restrained, professional clinical workspace.

### 3D inspection surface

- Black/dark neutral background.
- No unexplained green gradient, green radial glow or green-tinted canvas.
- Tooth anatomy remains clearly lit and readable.
- Existing clinical condition colours remain meaningful.
- Controls use Dontalist's established monochrome styling and restrained accent.
- Avoid floating-card clutter and oversized decorative panels.

### Main odontogram

- 2D arch view remains the primary overview.
- Selected tooth state is clear without relying on colour alone.
- Selected group and target count are always visible.
- Chart mode and procedure mode must be visually distinct.
- Use explicit action labels; avoid icons without text where the action is clinically important.
- Keep the tooth number and FDI numbering clear.
- Provide visible selection actions for arch/quadrant/group.
- Avoid making the 3D overlay the only way to edit a tooth.

### Procedure workflow

- Prefer a clear sequence with one main decision at a time.
- Do not put every possible field on screen simultaneously.
- Keep the chosen procedure and selected teeth visible throughout the flow.
- Do not use generic empty forms.
- Never preselect the first clinical procedure automatically.
- Show contextual controls only when the selected procedure/scope needs them.

### Periodontal workspace

- Use a dedicated, coherent layout for the chart and whole-mouth input sheet.
- Make active side (buccal/lingual), active layer and selected site visible.
- Use clinical colour only where it encodes a documented measurement/state.
- Do not use green as a generic visual theme for the 3D view or the periodontal page.

---

## 7. Clinical data integrity and safety constraints

These are non-negotiable:

- The existing chart engine remains the source of truth for tooth findings.
- The existing periodontal fields remain part of the same chart record.
- The existing treatment/procedure records remain the source of truth for planned/completed acts.
- Do not duplicate the same procedure or tooth condition in a second local-only state store.
- Do not overwrite an existing finding when adding a procedure unless the explicit mapping requires it and the dentist confirms the effect.
- Preserve the engine's status-versus-plan separation.
- Preserve destructive-change confirmation when changing tooth type or clearing existing data.
- Preserve undo/redo and server save semantics.
- Do not silently discard a draft when a request fails.
- Do not auto-confirm suggested diagnoses.
- Do not infer clinical findings from 3D geometry or visual appearance.
- Do not invent new diagnosis, periodontal classification or treatment rules.
- Do not weaken read-only/history restrictions.
- Do not change the database schema unless the current model cannot support a required, explicitly approved workflow. If a schema change appears necessary, explain why before implementing it.

---

## 8. Implementation sequence for Claude

Do not start by rewriting components. First map the current flow and prove each existing interaction.

### Phase A — Read-only audit

1. Read this document and `docs/odontogram-engine.md`.
2. Read the current chart, procedure panel, tooth editor, periodontal components, engine and store integration.
3. Trace how a chart edit is saved and how a procedure is persisted.
4. Identify which controls are functional, partially functional, hidden, or broken.
5. Run the application and inspect the actual interface in a browser.
6. Record reproducible failures with steps and expected/actual outcomes.
7. Do not modify source code during this phase.

### Phase B — Interaction design

Prepare a concise interaction map and annotated screen proposal for:
- Main 2D odontogram.
- Selected tooth state.
- Procedure-first composer.
- Multiple procedures in one session.
- Explicit 3D inspection.
- Orthodontics/bracket mode.
- Periodontal chart and whole-mouth sheet.

Resolve any conflict between this specification and the existing engine before coding. Do not solve UX ambiguity by inventing clinical data.

### Phase C — Implementation

Only after the audit and interaction map:
1. Separate tooth selection from 3D inspection.
2. Make procedure selection explicit and remove automatic first-item selection.
3. Implement the guided procedure workflow using the existing scopes and records.
4. Make orthodontic/bracket controls discoverable while preserving current 3D hardware rendering.
5. Make periodontal charting discoverable and fix verified functional defects.
6. Apply the requested black/dark 3D inspection surface.
7. Keep chart and procedure data connected to the existing persistence flow.

Do not change unrelated patient, billing, appointment, settings or public-site functionality.

### Phase D — Verification

Run the relevant unit tests and build. Then verify in-browser with at least:
- One natural tooth with multiple surface findings.
- One tooth with an existing restoration.
- One implant.
- One missing/extracted tooth.
- One orthodontic tooth with a bracket/appliance state.
- A multi-tooth selection.
- A planned procedure and a completed procedure.
- A procedure with no chart mapping.
- A procedure with a supported chart mapping.
- A periodontal chart with complete measurements.
- A periodontal chart with partially measured sites.
- A chart with no eligible present teeth.

Verify light and dark application themes, keyboard access, error states, save failures and reload persistence.

Do not claim that the periodontal chart or procedure flow is fixed until these checks have actually been performed.

---

## 9. Acceptance criteria

The work is complete only when all of the following are true:

- [ ] Opening the odontogram shows a clear 2D charting workspace.
- [ ] Clicking a tooth selects it without automatically opening 3D.
- [ ] The selected tooth exposes obvious actions for editing, adding a procedure and inspecting in 3D.
- [ ] 3D inspection opens only after an explicit user action.
- [ ] Closing 3D returns to the same tooth/group selection without losing work.
- [ ] Procedure creation starts with no procedure preselected.
- [ ] The dentist chooses the procedure before selecting or confirming its target.
- [ ] Individual tooth and multi-tooth targeting are clear and reviewable.
- [ ] Quadrant, upper arch, lower arch and whole-mouth scopes highlight the correct teeth.
- [ ] Multiple different procedures can be added in one clinical session.
- [ ] Planned and completed procedures remain distinct.
- [ ] Price-per-tooth and total-price semantics are unambiguous.
- [ ] Only explicit supported procedure mappings alter the odontogram.
- [ ] Brackets, archwire, ties and molar bands remain available and render from the actual orthodontic chart state.
- [ ] Orthodontic controls are discoverable without hunting through a generic Wear tab.
- [ ] Periodontal charting is a clearly visible first-class workspace.
- [ ] All supported periodontal inputs work, synchronize and persist.
- [ ] Empty periodontal states explain what is missing.
- [ ] The 3D inspection background is black/dark neutral, without the unexplained green wash.
- [ ] Clinical colours, tooth geometry and existing chart data are preserved.
- [ ] No duplicate clinical data store or unapproved schema change is introduced.
- [ ] Unit tests, build and browser verification results are reported accurately.

## 10. Instructions to Claude

This document is the product/UX brief, not permission to guess at clinical behaviour.

Study the existing implementation first. The application already contains a substantial odontogram engine, periodontal data model, treatment records and 3D assets. Reuse and improve them rather than replacing them with a generic dental chart.

The key product idea is:

**The dentist chooses what clinical task they are performing, selects the tooth or teeth, records the appropriate finding or procedure, and opens 3D only when deeper inspection is useful.**

The chart is the clinical record. The procedure list records planned/performed work. The 3D view visualizes the same chart. The periodontal workspace edits the same patient chart. Keep those relationships coherent.

Do not modify unrelated parts of Dontalist. Do not make a broad redesign before completing the read-only audit and interaction proposal.