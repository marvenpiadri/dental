# Dontalist (frontend and public site) — Instructions for Claude

This repository holds the Angular clinic app (`src/`, project `calendar-app`) and the public marketing site (`site/`, Angular SSR/prerender, built with `npx ng build site`). The backend is a separate repository (`marvenpiadri/dental-api`, Hono on Cloudflare Workers + Neon PostgreSQL) with its own `CLAUDE.md`. Do not merge the backend into this repository.

## Governing project documents — read before relevant work

These are durable project rules and specifications, not conversation-specific prompts. Read the relevant document in full; do not summarise or dilute its requirements.

| Document | Governs | Read before |
|---|---|---|
| [docs/design-system.md](docs/design-system.md) | **All frontend work** (app and site): Cloudflare as visual reference, no floating cards, borders, surfaces, typography, controls, light/dark, responsive, accessibility, mandatory UI review. | Any change to what a user sees. |
| [docs/implementation.md](docs/implementation.md) | The **only active implementation roadmap**: current work order, completed items, blockers, verification and tracker/report rules. | Picking or starting implementation work. |
| [docs/settings-redesign-implementation-brief.md](docs/settings-redesign-implementation-brief.md) | **Settings-only specification**: vertical Cloudflare-inspired layout, settings IA, editable clinic profile, canonical location, Maps and WhatsApp. Overrides general layout rules within Settings. | Any Settings work. |
| [docs/product-direction-country-packs.md](docs/product-direction-country-packs.md) | Current product boundaries and country strategy. | Product scope or country-specific work. |
| [docs/website-launch-checks.md](docs/website-launch-checks.md) | Current public-site launch blockers and verified claims. | Site launch, deployment or public clinic directory work. |

Also read the documentation index at `docs/README.md`. Read specialist references only when relevant: `DESIGN.md` (legacy design/architecture notes), `DENTEUS.md` (calendar contract), `docs/odontogram-engine.md`, `docs/document-system.md`, `docs/medication-allergy-library.md`, and `docs/third-party-assets.md`.

## Precedence and resolved conflicts

1. `docs/README.md` classifies every Markdown document as current, specialist, historical or archived. Do not treat historical/archived documents as current instructions.
2. `docs/design-system.md` applies to general frontend work. `docs/settings-redesign-implementation-brief.md` is more specific and overrides general layout rules for Settings only. `docs/implementation.md` is the only active implementation roadmap.
3. Product and architecture decisions in current project instructions take precedence over historical handoffs, audits and proposals.
4. **Form labels:** `DESIGN.md` says "clear labels above fields"; `docs/design-system.md` section 7 says placeholders inside inputs and no floating or overlaying labels. For new or changed UI, use placeholders inside inputs **and** keep an accessible name (`aria-label` or a visually hidden `<label>`). Existing forms are not rewritten unless they are being changed anyway.
5. **Cards and grids:** general UI follows `docs/design-system.md`. Settings specifically follows `docs/settings-redesign-implementation-brief.md`: no grid/tile layout in Settings. The calendar's structural grid remains intentional.
6. **Scope discipline:** a request limited to one area (for example "homepage and About only") does not start other roadmap tasks, even if they are next in `docs/implementation.md`.
7. Deployment, live sign-in checks (S1) and the Neon backup drill (#80) stay pending/blocked until the owner has completed Cloudflare access. Never mark them done.
8. **Licensing:** the owner has removed third-party asset licensing investigation from the launch checklist (30 Nov 2026). Do not spend time on it; leave the existing credits text unchanged.
9. **Devices:** desktop and tablet only. Phone UI is out of scope until the phone app work; do not add or test phone layouts.

## Working rules

- Work directly in the repository; inspect Git state first and preserve uncommitted changes.
- Do not invent functionality, data, claims, results, testimonials, legal pages or test outcomes.
- Do not mark a task completed without implementation and verification. Do not report tests or builds as passing unless they were run.
- Every UI change is checked in light and dark themes and at desktop and tablet widths, with keyboard focus and console errors reviewed.
- Reuse shared components and design tokens; avoid new dependencies and abstractions.
- Public copy never names internal technology (database, hosting). Explain user-facing results.
- English and French are both supported and must stay consistent; Arabic RTL is not planned.
- Product constraints: one clinic account is one physical location; payments are recorded manually (no online checkout); the two charts are the odontogram and periodontogram; no CNSS/CNOPS claims or PDFs in V1.
- Tests: app `npx ng test --watch=false`; build `npx ng build` (app) and `npx ng build site` (site).
- Commit in coherent milestones. Never commit secrets.
