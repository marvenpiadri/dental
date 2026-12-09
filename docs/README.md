# Dontalist documentation index

This index is the entry point for project documentation. It distinguishes current instructions from specialist technical references and historical records so implementation agents do not combine old proposals with current product decisions.

## Authority and precedence

1. **`CLAUDE.md`** — repository-wide working rules and routing.
2. **`docs/design-system.md`** — general frontend visual system.
3. **`docs/settings-redesign-implementation-brief.md`** — authoritative Settings-specific design and implementation brief. It overrides general grid/layout guidance for Settings only.
4. **`docs/implementation.md`** — the only active implementation roadmap and current work status.
5. **`docs/product-direction-country-packs.md`** — current product boundaries and country strategy.
6. **`docs/website-launch-checks.md`** — public-site launch blockers and verified claims.
7. Specialist documents below apply only to their named technical area.

If two documents conflict, follow the higher document in this list and record any unresolved product decision rather than guessing. Historical documents are evidence, not instructions.

## Current governing documents

| Document | Purpose | Status |
|---|---|---|
| [`CLAUDE.md`](../CLAUDE.md) | Repository instructions and precedence | **Current** |
| [`design-system.md`](design-system.md) | General UI rules; Cloudflare-inspired, integrated layouts, no default floating cards | **Current** |
| [`settings-redesign-implementation-brief.md`](settings-redesign-implementation-brief.md) | Settings IA, vertical layout, clinic profile, one location source, Maps and WhatsApp | **Current implementation specification** |
| [`implementation.md`](implementation.md) | Ordered implementation work, completed items, blockers and verification | **Only active roadmap** |
| [`product-direction-country-packs.md`](product-direction-country-packs.md) | Universal CRM, Morocco-first delivery, country boundaries | **Current product decisions** |
| [`website-launch-checks.md`](website-launch-checks.md) | Website launch state, public claims and deployment blockers | **Current launch reference** |

## Specialist technical references

Read these only when working in the relevant area. They are not general product roadmaps.

| Document | Scope | Notes |
|---|---|---|
| [`DENTEUS.md`](../DENTEUS.md) | Calendar behavior, scheduling contract and backend invariants | Specialist calendar contract; some implementation history is retained |
| [`odontogram-engine.md`](odontogram-engine.md) | Odontogram/periodontogram engine, 3D visualization, data integrity | Specialist clinical-engine reference |
| [`odontogram-periodontal-ux-redesign.md`](odontogram-periodontal-ux-redesign.md) | Procedure-first tooth selection, periodontal entry, orthodontics and 3D workspace UX | Active clinical UX implementation brief |
| [`medication-allergy-library.md`](medication-allergy-library.md) | Clinic-managed medication/allergy library behavior | Current domain behavior; not a national drug catalogue |
| [`document-system.md`](document-system.md) | Shared document content model and print renderer | Contains IndexedDB-era storage details; verify current implementation before relying on persistence statements |
| [`domain-model.md`](domain-model.md) | Domain ownership and historical backend mapping | Planning/reference only; not the live API or database schema |
| [`third-party-assets.md`](third-party-assets.md) | ToothFairy3 asset attribution and licence | Retain attribution/licence obligations |
| [`tools/implants/README.md`](../tools/implants/README.md) | Implant mesh generation and geometric validation | Tool-specific |
| [`tools/tooth-lib/README.md`](../tools/tooth-lib/README.md) | Tooth mesh generation | Tool-specific |
| [`tools/tooth-lib/source/ATTRIBUTION.md`](../tools/tooth-lib/source/ATTRIBUTION.md) | ToothFairy3 source attribution | Retain attribution/licence obligations |

## Historical audits and completed handoffs

These documents record what was inspected or implemented at a particular point in time. Their test counts, branches, feature gaps and task statuses must not be treated as current without re-verification.

| Document | Historical purpose | Handling |
|---|---|---|
| [`product-audit.md`](product-audit.md) | Frontend inventory and roadmap snapshot, dated 16 Nov 2026 | Historical snapshot; superseded for active task status by `implementation.md` |
| [`repository-audit-2026-11-10.md`](repository-audit-2026-11-10.md) | Source-level audit on an older branch | Historical evidence |
| [`audit/README.md`](audit/README.md) | Browser/test evidence from 16 Nov 2026 | Historical evidence; retain screenshots and audit trail |
| [`claude-handoff-2026-11-10.md`](claude-handoff-2026-11-10.md) | Old ChatGPT-to-Claude handoff | Historical; do not follow its old branch or backend deferral instructions |
| [`homepage-about-finalization.md`](homepage-about-finalization.md) | Detailed public homepage/About implementation brief | Completed work reference; not an active redesign request unless reopened |
| [`phase-2-checklist.md`](phase-2-checklist.md) | Earlier feature checklist | Explicitly historical; not a task list |
| [`release-gap-report.md`](release-gap-report.md) | 7 Nov 2026 release gaps | Explicitly historical; not a task list |
| [`version-1-release-checklist.md`](version-1-release-checklist.md) | V1 release checks from 10 Nov 2026 | Historical verification snapshot; not current release status |

## Superseded architecture proposals

These documents belong to earlier backend/database decisions. Keep them for provenance and migration history, but do not implement their proposals.

| Document | Why it is superseded |
|---|---|
| [`architecture-proposal-d1.md`](architecture-proposal-d1.md) | Earlier D1 architecture proposal; current repository instructions identify a separate `dental-api` backend using Hono, Cloudflare Workers and Neon PostgreSQL |
| [`d1-decisions-for-review.md`](d1-decisions-for-review.md) | D1 decision questionnaire contains unresolved options that were later decided or replaced |
| [`database-readiness-handoff.md`](database-readiness-handoff.md) | Describes the pre-backend IndexedDB handoff and says backend work is deferred; no longer current |
| [`../db/postgres-superseded/README.md`](../db/postgres-superseded/README.md) | Archived PostgreSQL prototype; its own note incorrectly says D1 replaced it, so treat only as historical prototype material |
| [`../db/postgres-superseded/postgres-readiness.md`](../db/postgres-superseded/postgres-readiness.md) | Old prototype schema and IndexedDB migration plan; not the live backend schema |

## Root-level notes

| Document | Scope | Status |
|---|---|---|
| [`DESIGN.md`](../DESIGN.md) | Legacy app design and architecture notes | Secondary reference; general UI rules are in `docs/design-system.md`; Settings brief overrides it |
| [`README.md`](../README.md) | Project setup and entry links | Current |
| [`DENTEUS.md`](../DENTEUS.md) | Calendar contract | Specialist reference |

## Cleanup rules going forward

- Do not create another general product audit, roadmap, release checklist or Claude handoff when an authoritative document already exists.
- Update `docs/implementation.md` for task status instead of creating parallel task lists.
- Put durable product decisions in the relevant governing document and link them here.
- Put implementation details in the specialist document for that subsystem.
- Date and label audits as historical evidence; never silently reuse their old statuses.
- When a specification is completed, mark it completed or historical in this index rather than leaving it looking like an active request.
- Do not copy the live API schema into this frontend repository. Link to or inspect the actual `dental-api` source when backend details matter.
