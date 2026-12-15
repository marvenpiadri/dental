# Dental engine — reconnaissance & architecture

Source studied: ZoliQua/Angular-Advanced-Odontogram v2.7.0 (MIT, © 2026 Zoltán Dul; port of React-Advanced-Odontogram). Payload version 2.22.
Licence notice: `src/app/denteus/odontogram/engine/vendor/LICENSE.odontogram`. Tooth SVGs are the author's own work, also MIT.

## Coupling map (why the shell was rejected)
| Layer | Source | Coupling | Decision |
|---|---|---|---|
| Registry axes, restorations matrix, validate, uiOptions, svgLayers | `core/registry/*` | pure | **vendored verbatim** (`engine/vendor/registry`) |
| Tooth record `defaultState` / `serializeState` / `hydrateState` + VALID_* sets, legacy migration | `core/state/payload.ts` | pure | **vendored** |
| Diagnoses derive / refine / packs / codes | `core/dx/*` | pure | **vendored** |
| FHIR R4 export/import, code systems | `core/fhir/*` | pure | **vendored** (needs `@types/fhir`) |
| Perio classification (2018 stage/grade) | `core/perioClassification.ts` | pure | **vendored** |
| Perio exam comparison | `core/state/examCompare.ts` | pure | **vendored** |
| Anatomy topology (FDI order, template/rot/mirror) | `core/anatomy/profiles.ts` | pure part only | **trimmed**; `measured` profile (4 MB art) not vendored |
| Chart/plan stores, caseMeta, perio setters, pulp setters | `core/state/{chart,caseMeta,perio,pulpApical}.ts` | module singletons + i18n | **re-implemented** per instance |
| Mutation rules, ds1 plan gating, rendering (`applyStateToSvgSingle`) | `core/odontogram.ts` (8.7k lines) | DOM + singletons | **re-implemented** as pure functions (rules read from source) |
| Shell UI, popups, CSS (62 KB global selectors) | `core/*.css`, components | DOM/global | **not used** — CRM-native UI |

## Architecture
- `engine/vendor/**` — MIT source, unmodified except strict-TS fixes (`['x']` index access) and a trimmed anatomy file.
- `engine/chart.ts` — pure: per-patient chart read/validate/write. No module state.
- `engine/exam.ts` — pure: explicit examination records, history, comparison.
- `engine/render.ts` — pure layer computation + SVG painting; owns no clinical truth.
- `engine/session.ts` — one instance per open chart; status/plan kept distinct.
- Angular components under `odontogram/` use the CRM design system and persist through `DentalStore`.

## Known source behaviours to preserve / flag
- Status vs plan: a status edit on a plan-edited tooth must confirm (ds1); unplanned teeth mirror status→plan.
- Caries on a filled surface is a *recurrent* (CARS) score, never primary ICDAS; hydrate infers CARS 3 only for legacy (<2.3) payloads.
- Derived diagnoses are suggestions (`dx` overrides add/suppress); never stored as confirmed.
- Unknown enum values fall back to defaults in `hydrateState` silently — the CRM wrapper reports them as import issues instead.

## Additions on top of the source behaviour (CRM-side, not in the library)
- **Planned** is derived (plan ≠ status per tooth), not a runtime-only "plan-edited" set, so plan protection survives a reload. Deviation from the source.
- `engine/numbering.ts`: FDI / Universal / Palmer are display only; stored data is always FDI. Primary teeth keep their permanent *position* (as in the source) and are labelled 51–85 on screen.
- `engine/perio.ts` `indexSummary`: O'Leary %, mean Silness-Löe PI and Löe-Silness GI (mean over teeth with at least one graded surface; the format cannot tell "scored 0" from "not scored").
- `chart-report.ts`: printable report; findings, plan ("planned, not performed") and suggested diagnoses ("not confirmed") are separate sections.
- `perio-graph.component.ts`: read-only probing picture; only charted sites get bars.
- Display options write `globals` (wisdom teeth, healthy pulp, base). A wisdom tooth with anything recorded is never hidden (`isBlankTooth`).
- Files tagged to a tooth (`PatientDocument.tooth`) are shown read-only in the tooth editor.

## Tests and old data
- 22 pure-logic test files were ported from the original library (`engine/vendor/**/__tests__`, MIT, `@ts-nocheck` as in the source). UI/DOM tests of the original shell were not ported: that shell is not used.
- Charts saved by the old embedded shell are `getStatusChart()` payloads (`{version, globals, teeth, case?, plan?}`); a spec builds that exact shape and checks it loads without issues and writes back identical teeth, plan, case data and globals. A chart from a real browser has not been loaded by hand.

## Not done
- The top view (premolars and molars; front teeth have no top drawing and keep the front one) is a per-browser display toggle, not the source's `occlusalVisible` global. Measured anatomy (4 MB of art) is not vendored.

## 3D chart, overlay and workflow (current state)

- **Layout:** the chart is full width. A plain click opens the tooth overlay (3D tooth + every option + history + files); Shift/Ctrl-click builds a group, then "Edit N teeth". Periodontal, Diagnoses and History sit under the chart. The act form is a bar under the chart.
- **Renderer** (`tooth-scene.ts`, `tooth-snap.service.ts`): the renderer only reads clinical state; the engine stays Three.js-free. Library meshes come from `tools/tooth-lib` (ToothFairy3 case F_026); hardware not in the scan is built in code: implant fixture (helical thread, collar, flutes, hex socket), braces (bracket, archwire, ties; molars get a band), ring around inflamed implants.
- **State to 3D:** surface caries (soft black taint, deeper with severity), failing-filling margins, neck decay, fillings by material, crowns/bridges/veneers/inlays tinted by type with a margin line, bridge pontic over a gap (`toothSelection: none` + bridge), primary teeth (smaller, shorter roots), tooth under gum (faint), implants replace the root, per-horn root work and fractures, malposition (rotation, drift, extrusion/intrusion), peri-implant collar.
- **Undo/redo:** every chart change goes through `commit()` in `dental-chart.component.ts` (50 steps; Ctrl+Z / Ctrl+Y). `editChart` never mutates its input (tested).
- **Clinical cues in the 3D tooth** (all read from the stored tooth record, none invented): mobility arrow (grade sets its size), open-contact dots (mesial/distal), apicoectomy (roots clipped 15 % from the longest tip, gold retro-fill disc on each cut root), extraction wound (extracted tooth), parapulpal pins, root concavity (shaded groove on the mesial/distal root faces, mild/deep; a shading cue, not modelled geometry), CEJ line (solid teal = detectable, grey dashes = not detectable), and a translucent gingival collar whose width follows the recorded gum thickness (thin/medium/thick) and whose margin follows the Miller class.
- **Not in 3D:** bone loss, and any gum or bone around implants (only the peri-implant ring). Primary teeth reuse permanent meshes. Root concavity has no real anatomy, only shading.
- **3D periodontal layer** (tooth overlay, "Gums and probing"): `setPerio` in `tooth-scene.ts` draws from `toothViz()` in `perio-viz.ts` only. The collar margin follows the six gingival-margin readings (`levelAt`); each site gets a bar from margin to probe tip (colour by `pocketTone`), a dark dot at the attachment level (CAL = PD + recession), a red dot for bleeding, a yellow dot for suppuration; plaque (per surface), furcation entrances (size by grade) and mobility are shown where recorded. "Mark changes since this exam" in the tooth's History tab passes an earlier exam's reading as `before`: a ring marks every site whose PD moved 2 mm or more (red deeper, green shallower, the same `pdChange` rule as the 2D chart). Unprobed sites are left out, never drawn as 0 mm. Implants are not probed in 3D.
- **Open clinical questions for a dentist:** which materials are valid for which restoration types in each market; whether "no tooth status" and "missing after extraction" should differ visually (a gap now shows solid grey, a socket after extraction a faint outline).

## Tooth history

`engine/tooth-history.ts` (`toothTimeline`) builds one tooth's history from the frozen examination snapshots and the patient's treatment items; nothing is stored. Each exam shows what was recorded (caries, fillings, restoration, endo, pulp/apical diagnosis, mobility, deepest PD/CAL, bleeding sites), the fields that changed since the previous exam (`compareExaminations`), and the probing change per site. The first exam says there is nothing earlier. Procedures on the tooth (planned or done, with surfaces) join the same list; quadrant or whole-mouth acts are not shown on a single tooth. Shown in the tooth overlay's History tab.

## Periodontogram (2D, same chart)

`perio-chart.component.ts` (`den-periodontogram`) is the periodontal mode of the one patient chart. It reuses `den-tooth-tile` (same tooth art, numbering, missing/implant states and hidden-tooth rule as the odontogram) in the same FDI arch order, and draws the six sites of the surface being viewed, a margin/pocket strip, plaque/bleeding/pus dots, furcation and mobility tags around each tooth. `perio-viz.ts` reads the chart (CAL = PD + recession); edits leave as the same `ToothEdit` the six-site sheet emits. It stores nothing. The 3D periodontal layer is in the tooth overlay (see above).
