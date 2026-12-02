# Dontalist — Implementation Priorities and Website Improvements

## Working instructions

Read `CLAUDE.md` and all project documentation it references before beginning.

Work directly in the repository. This is an implementation task—not a request to produce another plan. Inspect the code and existing task tracker first, preserve working functionality, and execute the priorities below in order.

Follow `docs/design-system.md` (or the corresponding design rules file) for every UI change.

- Do not ask for approval at every step.
- Do not silently skip tasks or change their priority.
- Do not invent functionality, data, claims, results or test outcomes.
- Do not mark a task completed without implementation and verification.
- Avoid unnecessary rewrites, dependencies and abstractions.
- Continue with unblocked work if an individual task has a blocker.
- Make sensible milestone commits, rather than excessive tiny commits.
- Keep the tracker accurate throughout the work.

## Execution order

### 1. S6 — Letters, prescriptions, templates, tooth files and laboratory files

Finish the server-backed implementation of:

- Letters.
- Prescriptions.
- Templates.
- Tooth files.
- Laboratory files.

Requirements:

- Use server persistence and existing architecture.
- Implement appropriate create, read, update and delete operations where relevant.
- Associate data correctly with patients and other relevant entities.
- Implement and verify permissions.
- Handle loading, empty, error and success states.
- Verify that data remains correct after refresh and across sessions.
- Do not rely on IndexedDB or local persistence as a fallback.
- Preserve the existing working patient-document functionality.

### 2. S7 — Practice-management features

Complete the server-backed frontend for:

- Practice expenses.
- Equipment.
- Stock/inventory.
- Suppliers.
- Laboratory orders.
- Services and prices.
- Insurance.
- Reports.

Requirements:

- Implement the appropriate CRUD workflows.
- Connect features to the backend and verify persistence.
- Verify permissions and data relationships.
- Ensure report calculations reflect actual persisted data.
- Handle loading, empty, error, validation and success states.
- Verify refresh and navigation behavior.
- Ensure consistent UI and light/dark themes.

### 3. S8 — Remove frontend IndexedDB and demo-seed dependency

- Identify and remove obsolete frontend IndexedDB persistence, services, adapters and fallback paths that are no longer needed.
- Remove obsolete demo-seed dependencies from the frontend.
- Ensure the application relies on the intended server-side persistence.
- Create a server seed script where required.
- Make the seed script safe and idempotent, with clear development-only usage.
- Ensure it is not automatically run in production.
- Verify that removing local persistence does not break the application.

### 4. Task #79 — Benchmark and cost comparison

Inspect the task and existing implementation/evidence.

- Determine whether it is genuinely completed.
- If incomplete, finish it.
- Do not invent benchmark results, costs or conclusions.
- Document methodology and actual results appropriately.
- Update the tracker based on evidence.

### 5. Launch-required 3D and implant tasks

These tasks are required for launch; do not treat them as optional or defer them without an actual blocker.

Inspect and complete the relevant tasks, including:

- #86–#89.
- #92.

Scope includes:

- Implant crowns on the jaw page.
- Implant options and representation in the odontogram.
- Implant options and representation in the periodontogram.
- Related interactions, data handling and persistence, as required by the existing architecture.

Requirements:

- Build on the existing 3D implementation.
- Do not replace real functionality with placeholders.
- Verify interaction behavior and persistence where applicable.
- Test light/dark and responsive behavior (desktop and tablet only).
- Avoid regressions in existing odontogram, jaw and periodontogram functionality.

### 6. Public website footer redesign and social links

Redesign the footer so it has a deliberate Dontalist identity and is not a generic footer.

Include the official social profiles:

- X/Twitter: `@dontalist` — https://x.com/dontalist
- Facebook: `@dontalist` — https://www.facebook.com/dontalist
- Instagram: `@dontalist` — https://www.instagram.com/dontalist
- YouTube: `@dontalist` — https://www.youtube.com/@dontalist
- TikTok: `@dontalist` — https://www.tiktok.com/@dontalist

Requirements:

- Use recognizable, accessible social icons and links.
- Ensure links point to the exact official URLs above.
- Include purposeful navigation, contact and legal/trust links only where destinations and content are real.
- Provide concise, meaningful brand copy.
- Responsive desktop, tablet and mobile layouts.
- Verify keyboard navigation, focus and hover states.
- Verify both light and dark themes.
- Do not use placeholders or invent pages, contact information or legal claims.

### 7. Homepage — messaging, product clarity and visitor journey

Review and improve the homepage while preserving existing working product demonstrations and features.

The homepage should:

- Explain what Dontalist is and the real problems it addresses in dental practice workflows.
- Explain patient records, charting, treatment planning, appointments, billing and relevant workflows accurately.
- Present actual product evidence through existing product screens, demonstrations or walkthroughs where available.
- Avoid unsupported claims, fabricated statistics, testimonials, milestones or guarantees.
- Make the software-only path clear for visitors who are not interested in partnerships.
- Clarify access and partnership paths without forcing every visitor toward a partnership CTA.
- Explain ecosystem components and their availability accurately, distinguishing existing features from planned or in-development components.
- Maintain the established UI design system.

### 8. Other public website pages

Review the remaining public pages and improve them where justified.

#### Clinics directory

- Explain what the directory is, who may be listed and how listing works, using only verified facts.
- Clarify listing meaning and opt-in/participation details only where accurate.
- Improve empty states so the page does not feel abandoned.
- Improve contextual calls to action.
- Do not invent clinic data or profile fields.

#### About

- Clarify Dontalist's purpose, direction and vision.
- Explain the product and broader ecosystem accurately.
- Do not invent founder stories, milestones, history or achievements.
- Keep technical transparency and credits appropriately presented without overwhelming the page.

#### Navigation and shared site elements

- Keep navigation focused and intuitive.
- Clarify routes for software, clinics, partnerships, About and application access.
- Review shared components for consistency and usability.

#### Trust, legal and SEO

- Improve legal and trust links only when the content or destinations exist and are accurate.
- Review page titles, descriptions, canonical URLs, hreflang, Open Graph, language consistency and relevant structured data.
- Use structured data only when it is accurate and appropriate.
- Check English and French consistency.

### 9. Clinic self-service profile editing — postponed

Do not begin clinic self-service profile editing yet.

This includes editing a clinic's profile inside the application, including logo, cover, gallery and uploads. It remains postponed until deployment and the other priorities are completed.

### 10. Deployment and live checks — postponed

Deployment is postponed until the user finishes Cloudflare access.

Do not deploy, perform live sign-in checks (S1) or run the Neon backup drill (#80) yet.

Do not treat these as completed. Preserve them as pending/blocked and continue other work.

## UI requirements throughout

- Follow the Dontalist Cloudflare-inspired design system.
- Reuse shared components and design tokens.
- Consistent borders, surfaces, typography, spacing and component behavior.
- Avoid generic AI-generated UI, excessive rounded cards, gradients, shadows and decorative clutter.
- Inputs use placeholders inside; do not use floating labels or labels overlaying inputs.
- Maintain accessible names and semantics.
- Test light and dark themes and responsive behavior for changed pages.

## Verification

For each milestone:

- Run relevant tests.
- Run the build and report the actual result.
- Test the changed interactions and workflows.
- Check persistence, permissions and data integrity where relevant.
- Review UI in light and dark themes.
- Capture and review screenshots where the existing workflow supports it.
- Check for console errors and regressions.
- Do not report tests as passing unless they were actually executed.

## Tracker and final report

Update the task tracker with evidence-based status. Do not mark incomplete or postponed tasks as done.

At the end, report:

1. Tasks completed.
2. Tasks verified, and how they were verified.
3. Test results.
4. Build results.
5. Tracker updates.
6. Commits made.
7. Remaining tasks.
8. Exact blockers.

Keep the report factual. Continue executing unblocked work instead of stopping to produce a plan.

## Status — 2 Dec 2026

Done and merged to `main` (both repositories): S6, S7, S8 (no IndexedDB, no local mode, no TiDB Worker prototype; the only browser storage left is two display preferences), #92 implants (odontogram, periodontogram; the backend stores the exact implant tooth the app writes, tested on real PostgreSQL), footer, homepage and About.

Pending / blocked on Cloudflare access and a deployment: deploy the API Worker and apply the migrations (incl. 0016), set `PUBLIC_API_URL` and the other secrets on both Workers, S1 live sign-in checks, #80 Neon backup drill, #79 benchmark (needs the deployed service), the public clinic page backed by the live API, and a first end-to-end browser pass against the real backend.
Postponed by decision: self-service clinic profile editing and uploads.
