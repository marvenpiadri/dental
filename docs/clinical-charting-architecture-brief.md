# Dontalist Clinical Charting Architecture — 3D Tooth Workspace & Periodontal Examination

**Document type:** Product, clinical-workflow and architecture investigation brief  
**Status:** Investigation and proposal only — implementation is not authorized  
**Related specification:** `docs/odontogram-clinical-workflow-audit.md`  
**Repository:** `marvenpiadri/dental`

---

## 1. Purpose and governing product decision

Reassess the odontogram, 3D tooth editor, periodontal chart and treatment workflow as one coherent patient clinical-record experience.

The existing application already contains a substantial chart engine, tooth editor, periodontal components, procedure composer and 3D assets. The task is to understand how these pieces actually work, identify where their responsibilities have become coupled, and propose a safer and clearer clinical workflow. Do not replace them with a generic dental chart.

The governing distinction is:

- **Examination and findings:** what the clinician observes and documents.
- **Diagnosis and assessment:** the clinician's interpretation of the available evidence.
- **Treatment planning:** what the clinician intends to do.
- **Treatment performed:** what was actually carried out and documented.

These concepts may be linked, but they must not be treated as interchangeable records.

A dentist must be able to document a finding or perform a periodontal examination without being forced to create a billable procedure, choose a price, or mark a treatment status.

**The 3D tooth workspace is a clinical working environment, not merely a viewer or tooth selector.** It should support detailed anatomical examination, recording findings and intentionally creating treatment procedures.

**The periodontal examination is an independent clinical workflow.** It must not depend on opening the odontogram's procedure composer to unlock its inputs or save its measurements.

All workspaces belong to the same patient clinical history. Shared context must not mean forced workflow dependencies or duplicated clinical records.

## 2. Existing audit findings that must be revalidated

The previous browser audit reported the following. Treat these as leads to reproduce, not as permission to assume the current branch still behaves identically.

### 2.1 Odontogram and procedure coupling

The previous audit reported:

- Opening Patients → Procedures & chart displayed a read-only chart.
- A normal tooth click opened the full-screen 3D overlay.
- The 3D editor's controls were disabled until **Add procedure** was clicked.
- Saving was tied to the procedure composer.
- Cancel discarded edits.
- The patient page did not bind the chart's save output directly.
- A dentist could not record a simple finding without entering the procedure workflow.

Reproduce the full path from patient record to chart interaction, state change, API request and persisted data. Establish whether Add procedure is acting as an editing-mode switch, transaction boundary, procedure composer, or a combination.

### 2.2 Periodontal coupling and save defect

The previous audit reported:

- All 192 periodontal sheet inputs were disabled before Add procedure.
- Adding a procedure enabled periodontal inputs.
- A periodontal-only save failed with a misleading procedure validation message.
- Clicking a tooth tile as an additional step allowed saving.
- That save created an unrelated Filling × 400 MAD procedure.
- Periodontal measurements survived reload only after using that workaround.

Reproduce this with network/API inspection and database verification. Identify exactly which records are written and why. A periodontal examination must never create an unrelated treatment item as a side effect.

### 2.3 Orthodontic state and rendering

The previous audit found per-tooth fields such as `orthoAppliance`, `orthoDrift`, `orthoVertical` and `orthoRotation`, a bulk braces action, and existing 3D bracket/archwire/tie/molar-band geometry.

It also reported that the model does not contain a full arch-level wire record and that some appliance states do not appear clearly in the 2D chart.

Recheck the actual valid values, renderer conditions, save path and visual result. Distinguish persisted orthodontic data from geometry that is only rendered from that data. Do not claim that the existence of geometry means the application already supports full orthodontic appliance management.

### 2.4 3D visual issues

The previous audit attributed the green tint to the CSS background behind a transparent 3D renderer. It also reported overlapping anatomical labels, a full-screen modal that hides the 2D chart and tab wrapping at tablet widths.

Verify these issues again at practical desktop and tablet sizes and in both application themes.

## 3. Product architecture to investigate

Propose a coherent architecture with the following distinct clinical workspaces:

1. **2D odontogram — whole-mouth overview**
   - Full-mouth tooth chart and FDI numbering.
   - Quick tooth selection and multi-selection.
   - Overview of current findings and treatment state.
   - Visible actions to open the tooth-level workspace, record supported findings, and manage treatment.
   - Arch/quadrant selection where appropriate.

2. **3D tooth clinical workspace — detailed tooth-level work**
   - Anatomical surface and region selection.
   - Detailed clinical examination and finding entry.
   - Existing tooth condition and restoration context.
   - Intentional procedure creation.
   - Relevant tooth history.
   - Orthodontic context and rendering.

3. **Periodontal examination — independent examination**
   - Screening or other supported examination types.
   - Baseline/full charting where indicated.
   - Follow-up/review examinations.
   - Six-site measurements and supported additional periodontal findings.
   - Independent save, history and comparison.

4. **Procedures and treatment plan — intentional intervention records**
   - Planned procedures.
   - Completed procedures.
   - Target teeth, groups or anatomical regions where supported.
   - Date, status, price and procedure-specific details.
   - Links to relevant findings/diagnoses when supported.

5. **Shared patient clinical history**
   - A coherent chronological view of examinations, findings, diagnoses, plans and completed treatment.
   - Clear origin, author/clinician and date where the existing model supports them.
   - No duplicate shadow records created merely for presentation.

Do not turn each concept into an arbitrary tab. Recommend navigation and layouts based on the real application and the clinical tasks.

## 4. 3D tooth workspace: original intention and required behavior

The 3D editor was designed to do more than show a model. Investigate how its anatomical interactions can become a genuine clinical workflow.

### 4.1 Two separate actions in the same workspace

**Record finding**

The dentist selects a tooth and anatomical surface/region, then records an existing clinical condition using supported chart fields.

Examples may include caries, fracture, existing/defective restoration, wear or endodontic findings, but only use categories that the actual model supports. Do not invent new clinical classifications.

Recording a finding must not require:
- Creating a procedure.
- Selecting a price.
- Selecting a planned/completed status.
- Creating an invoice or treatment item.

**Add procedure**

The dentist intentionally creates a treatment plan or records treatment performed.

Examples may include filling, crown, extraction, implant or root canal only where supported by the current catalogue and data model.

The procedure should have its own target, date, price/status and other supported details. It may be associated with relevant findings, but it must remain a distinct treatment record.

### 4.2 Example: finding first, treatment optional

A dentist identifies caries on the occlusal surface of tooth 16:

1. Select tooth 16 in the 2D chart.
2. Explicitly open its 3D clinical workspace.
3. Select the occlusal surface.
4. Record the caries finding.
5. Save the finding as a clinical record.
6. Optionally choose Add procedure and create a filling plan.
7. Review the association between finding and proposed treatment.

The dentist must be able to stop after step 5. No filling or price should be created automatically.

### 4.3 Example: procedure-first when that is the actual task

A dentist intends to plan an implant:

1. Select the relevant tooth position.
2. Open the tooth's clinical workspace.
3. Choose Add procedure.
4. Select Implant from the supported catalogue.
5. Configure its supported details and target.
6. Review and save the planned procedure.

Procedure-first is appropriate when the dentist's intention is to create a procedure. It is not appropriate as a universal unlock step for all clinical editing.

### 4.4 Anatomical interaction audit

Inspect and report:

- Selectable crown surfaces and regions.
- Selectable root/anatomical regions.
- Surface naming and orientation.
- How selected meshes map to the chart's data representation.
- Whether a finding can be assigned to a specific surface or only to a tooth.
- How multiple findings on one tooth are represented.
- Whether existing restorations and conditions render from persisted chart state.
- Whether planned and completed treatments are visually distinguishable.
- What happens when a user changes a surface selection before saving.
- Whether 3D selections survive closing/reopening the workspace.
- How 3D interactions behave when WebGL or a model asset fails.

Do not infer a clinical condition from geometry or automatically diagnose based on a selected mesh.

### 4.5 2D/3D relationship

Recommended direction to evaluate:

- A normal click on a 2D tooth selects it; it does not unexpectedly open a modal.
- The selected tooth exposes explicit actions such as **Open clinical workspace**, **Record finding**, **Add procedure** and **History**, as appropriate.
- The 3D workspace opens intentionally and returns to the same tooth and selection context.
- The 2D chart remains the whole-mouth overview.
- The 3D workspace provides detailed tooth-level examination and treatment planning.
- The same clinical data is reflected in both views; do not create a separate 3D-only store.

Assess a docked panel, split view or focused overlay based on the real UI. Do not choose a layout solely because it is fashionable.

## 5. Periodontal examination: independent workflow

Periodontal charting must be accessible and editable without Add procedure.

It must save as a periodontal examination, not as a side effect of a filling or another procedure.

### 5.1 Existing supported measurements to preserve and audit

Revalidate the actual model and UI for:

- Six-site probing depths.
- Gingival recession/margin.
- Clinical attachment level (CAL), including whether it is stored or derived.
- Bleeding on probing.
- Suppuration.
- Plaque.
- Furcation.
- Mobility.
- Bone-related findings.

Do not assume all are currently editable in every view. Report which are stored, derived, displayed, editable and persisted.

Preserve the whole-mouth sheet, periodontogram visualization, site selection and keyboard navigation where functional.

### 5.2 Examination lifecycle

Investigate how to support, using the smallest safe model:

- Starting a new examination.
- Examination date and clinician/author where supported.
- Examination type where clinically and technically justified.
- Entering measurements.
- Saving incomplete/partial work.
- Completing an examination.
- Reviewing a previous examination.
- Comparing a new examination with a previous one.
- Correcting a saved examination while preserving the previous clinical record and an audit trail.

A blank site is not a zero measurement. Explicitly distinguish unmeasured, measured zero, not applicable, missing/excluded tooth and intentionally skipped measurement wherever the model supports those states.

Do not require all 192 sites to be measured in every clinical context.

### 5.3 Examination types and clinical context

Research and explain the difference between periodontal screening, baseline comprehensive charting and follow-up/review charting. Do not impose a full-mouth 192-site workflow on every encounter by default.

Do not invent periodontal diagnostic thresholds, staging, grading or treatment rules. Identify which details are jurisdiction-specific and which are general workflow principles.

### 5.4 Periodontal history and comparison

Evaluate:

- Separate examination records rather than one overwritten chart.
- Historical measurements by site.
- Comparison of current and previous probing depth/CAL where valid.
- BOP and other supported changes.
- Examination date and responsible clinician.
- Handling missing teeth, implants and excluded sites.
- Partial examinations and incomplete records.

Explain whether the existing API and schema can represent this safely. If not, propose the smallest necessary change and justify it.

### 5.5 Required browser verification

Test a real chart and report reproducible steps for:

- Correct FDI ordering and tooth/site mapping.
- Buccal and lingual views.
- Six sites per tooth.
- Synchronization between sheet, visualization and detail editor.
- Keyboard Enter navigation.
- Entering, clearing and saving probing depth.
- Entering and saving recession independently of probing depth.
- BOP toggling and persistence.
- Suppuration, plaque, furcation, mobility and bone layers where supported.
- Missing teeth and implants.
- Partial charting.
- Undo/redo if supported.
- Read-only/history behavior.
- Reload and reopening persistence.
- Comparing examinations if the capability exists.

For each test, state expected result, actual result, browser evidence and whether it is verified or source-only.

## 6. Orthodontics: preserve the clinical capability

Orthodontics is part of the odontogram and 3D experience, not decorative content.

Audit:
- Existing appliance fields and valid values.
- Per-tooth versus arch-wide state.
- Upper/lower/both arch actions.
- Bracket, archwire, tie and molar-band renderer logic.
- 2D chart representation.
- Save and reload behavior.
- Individual overrides and removal behavior.

Propose a discoverable orthodontic workflow that preserves existing functionality.

Do not claim the application supports archwire management if it only renders wire geometry from per-tooth flags. If a true arch-level appliance record is needed, describe the clinical purpose, data relationships and migration implications as a future/approval-gated architecture change. Do not implement or change schema.

## 7. Clinical data integrity and persistence investigation

Trace actual components, services, stores, API endpoints and database relationships for:

- Tooth findings and surface associations.
- Examination records/revisions.
- Periodontal measurements.
- Diagnoses and assessments, if present.
- Planned procedures.
- Completed procedures.
- Procedure-to-tooth associations.
- Procedure-to-finding associations, if present.
- Orthodontic appliance state.
- Undo/redo and save semantics.

Answer:

1. Which records are currently independent?
2. Which records are coupled to the procedure composer?
3. What exact requests and writes occur when saving each workflow?
4. What does Cancel discard?
5. What happens on a network/API failure?
6. Can a partial examination be saved and resumed?
7. Can multiple examinations exist for the same patient, including on the same date?
8. Are historical records immutable, versioned or overwritten?
9. How are corrections attributed and preserved?
10. Can a procedure target multiple teeth without losing per-tooth associations?
11. What is the smallest safe way to link a treatment plan to a relevant finding?
12. Which proposed capabilities require API/schema changes?

Do not propose a new table or duplicate store until you have demonstrated why the current model cannot represent the requirement. Distinguish a true schema requirement from a service/API or UX problem.

Clinical record integrity requirements:
- Do not silently overwrite historical examination data.
- Do not turn an empty measurement into zero.
- Do not create an unrelated procedure as a side effect of saving findings.
- Do not automatically mark treatment completed when a chart finding changes.
- Do not infer diagnosis from a visual mark.
- Preserve current status-versus-plan semantics.
- Preserve undo/redo and server persistence behavior.
- Preserve drafts on recoverable save failures.
- Explain audit trail and correction behavior.

## 8. Research requirements

Use primary clinical guidance, professional dental organizations, academic sources and official dental software documentation. Research workflow principles rather than copying another product's UI.

Starting references:

- SDCEP periodontal charting: https://periodontalcare.sdcep.org.uk/supporting-tools/periodontal-charting/
- SDCEP baseline periodontal charting: https://periodontalcare.sdcep.org.uk/supporting-tools/periodontal-charting/baseline-periodontal-charting/
- SDCEP review charting: https://www.periodontalcare.sdcep.org.uk/guidance/assessment/special-tests/full-periodontal-examination/review-charting/
- Open Dental periodontal chart: https://www.opendental.com/site/0_periochart.html
- RCDSO clinical resources and recordkeeping guidance: https://www.rcdso.org/en-ca/rcdso-members/your-practice/clinical-resources-and-guidelines
- ADA practice resources and patient record documentation: https://www.ada.org/resources/practice/practice-management/documentation-patient-records

For each source:
- Identify the exact relevant recommendation or capability.
- Give the source title and link.
- Distinguish clinical guidance from software behavior.
- Identify jurisdiction and date/version where available.
- Do not claim a foreign guideline is automatically binding in Morocco or every Dontalist market.
- Do not invent clinical standards where the source does not support them.

Also research established approaches to:
- Separating findings, diagnoses, treatment plans and completed treatment.
- Preserving previous dental examination records.
- Periodontal baseline and review comparisons.
- Tooth/surface-level charting and treatment workflows.

## 9. UX proposal requirements

Return concrete interaction flows and layouts, not generic statements such as "make it intuitive."

Cover:

1. Patient clinical record navigation.
2. 2D odontogram overview.
3. Single and multiple tooth selection.
4. Explicit entry into the 3D clinical workspace.
5. Anatomical surface selection.
6. Recording a finding without creating a procedure.
7. Adding a procedure from the same 3D workspace.
8. Linking findings and treatment plans safely.
9. Reviewing planned versus completed procedures.
10. Orthodontic workflow and arch-wide actions.
11. Independent periodontal examination.
12. Partial/incomplete examination save and resume.
13. Historical periodontal review and comparison.
14. Unsaved changes, cancel, save failure and recovery.
15. Desktop, tablet and keyboard behavior.

For each workflow state:
- What the dentist sees.
- What action they take.
- What validation is required.
- What record is created or updated.
- What happens after successful save.
- What happens after failure or cancellation.

Use realistic dental scenarios. Explain the reasoning behind the interactions.

## 10. Visual direction

Keep Dontalist's established restrained clinical UI language.

- 2D odontogram remains the whole-mouth overview.
- 3D clinical workspace should use a neutral black/dark background, without an unexplained green wash.
- Preserve tooth geometry, meaningful material/condition colors and orthodontic assets.
- Keep anatomical labels legible and prevent collisions.
- Keep controls accessible at desktop and tablet widths.
- Avoid floating-card clutter, decorative UI and oversized backgrounds.
- Do not redesign unrelated application screens.

The 3D view should feel like a clinical instrument. Its visual design must reinforce the task, not make it a decorative showcase.

## 11. Required deliverable

Return one comprehensive report with these sections:

1. **Existing architecture:** actual components, services, models, endpoints and data relationships.
2. **Verified current behavior:** browser-tested behavior, source-only findings and untested areas clearly separated.
3. **Clinical research:** source-backed workflow principles, comparisons and jurisdictional caveats.
4. **3D workspace proposal:** how to support examination/findings and intentional procedure creation in one clinical environment.
5. **Periodontal architecture:** independent lifecycle, persistence, partial examinations, history and comparison.
6. **Orthodontic workflow:** existing capability, missing persisted concepts and safe UX.
7. **Unified clinical workflow:** how all workspaces share patient context without forced dependencies.
8. **Data architecture:** current capabilities, gaps, smallest necessary API/schema changes and integrity risks.
9. **UX proposal:** concrete screens and end-to-end clinical scenarios.
10. **Implementation sequence:** small safe stages, dependencies, risks and browser acceptance tests.
11. **Outstanding decisions:** only decisions that genuinely require product-owner approval.

For every proposed change, classify it as:
- Existing functionality to preserve.
- Verified bug to fix.
- UX improvement.
- API/service change.
- Schema/architecture change.
- Future enhancement.

Separate essential corrections from optional improvements. Do not bundle everything into one unbounded redesign.

## 12. Strict execution and Git constraints

**This assignment authorizes investigation and documentation only. It does not authorize implementation.**

- Do not modify `main` directly under any circumstances.
- Do not modify application source, styles, translations, tests, database schemas or API code.
- Do not modify existing documentation.
- Do not commit, push or open a pull request.
- Do not implement any proposed change.
- Do not make unrelated changes.
- Do not claim browser verification unless you actually performed it.
- Do not claim a feature works because a component or control exists.
- Do not invent clinical rules, diagnosis thresholds, treatment mappings or unsupported data.
- Do not introduce schema changes without explaining why they are necessary.
- Preserve all existing useful clinical functionality.

If local infrastructure is unavailable, state exactly what could not be tested and why. Do not substitute assumptions for browser verification.

**Stop after delivering the complete audit, research and UX/data architecture proposal. Wait for explicit approval before implementation.**

## Final product principle

The dentist chooses the clinical task they are performing.

- The **2D odontogram** provides the whole-mouth overview and selection.
- The **3D tooth workspace** provides detailed anatomical examination, findings and intentional treatment planning.
- The **periodontal workspace** provides independent periodontal examinations and historical review.
- The **treatment plan** records what the dentist intends to do.
- **Completed procedures** record what was actually performed.
- The **patient clinical history** connects these records without forcing one activity to create another.

The goal is not simply to reorganize existing tabs. It is to make Dontalist's clinical capabilities coherent, reliable and faithful to the way dental records are created and used.
