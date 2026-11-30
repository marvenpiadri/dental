# Dontalist Homepage & About Page — Recommended Finalization Plan

**Purpose:** Turn the current public site into a finished, trustworthy product website without losing the visual direction that is already working.

**Scope:** Homepage, About page, and the shared header/footer/SEO/accessibility work that directly affects those pages.

**Repository baseline reviewed:** `marvenpiadri/dental`, branch `feat/dontalist-site`, commit `23c4b451cd1d754a7670b6550cf40ce7e903f3a2` (29 November 2026).

**Working mode:** This is an implementation brief, not a request for another redesign proposal. Inspect the current branch first, then carry out the approved work in the order below. Where a fact, licence or commercial claim cannot be verified, do not invent an answer: mark it as blocked and continue with the work that is not dependent on it.

**Audit limitation:** This review is based on the repository source and stylesheets at the commit above. A live browser fetch of `dontalist.com` failed at DNS resolution during the review, so the live rendering, deployed assets, console, network behaviour and actual mobile layouts have not been independently verified. Claude must perform those browser checks before calling the work complete.

---

## 1. Finalization goal

The site should make five things clear, quickly and credibly:

1. **What Dontalist is:** dental practice management software.
2. **What the software actually helps a clinic do:** manage patient records, appointments, clinical charting, treatment planning and billing, subject to verification against the current production app.
3. **What makes it distinct:** its interactive 3D odontogram and the way the clinical record connects to the clinic's daily workflow.
4. **What exists today versus what is still planned:** never blur the distinction.
5. **What a visitor can do next:** open the software or explore a separate partnership relationship.

The homepage should sell understanding through real product demonstrations, not just slogans. The About page should explain Dontalist's purpose, direction and current state—not repeat the homepage feature list.

## 2. Non-negotiable design constraints

### Explicit visual reference: Cloudflare

Cloudflare is the explicit UI design reference for Dontalist:

- https://www.cloudflare.com/
- https://dash.cloudflare.com/
- https://developers.cloudflare.com/
- https://developers.cloudflare.com/style-guide/

Use the restrained, structured, technical visual language: deliberate borders, clear hierarchy, clean typography, disciplined spacing, purposeful surfaces and integrated layouts. Do not copy Cloudflare branding, logo, copy or proprietary assets.

### No floating-card UI

I strongly dislike floating cards. This is a strict design constraint, not a preference to interpret loosely.

- Do not wrap every section, feature, metric, screenshot or text block in a detached card.
- Do not create nested cards or a dashboard-style grid of rounded boxes.
- Do not use shadows and elevation as the primary way of structuring content.
- Prefer content integrated into the page, section boundaries, consistent borders, dividers, compact rows, lists and restrained surface changes.
- A panel is acceptable only when it serves a genuine functional or structural purpose.
- Do not replace the current page with a generic AI-generated SaaS template.

Preserve the existing black/white/neutral visual identity, cyan accent restraint, border-led section structure, typography and spacing conventions. Reuse existing tokens and components. Review both light and dark themes. Do not create a new visual system for these pages.

**Important:** A product screenshot placed inside a restrained device frame is not automatically a floating card. Keep genuine product imagery useful, but review unnecessary shadows, excessive rounding and decorative framing.

## 3. Findings from the current implementation

### Homepage — what is already working

Keep and improve these assets rather than rebuilding them:

- The headline **“Stop drawing teeth. Chart them.”** is distinctive and worth preserving.
- The 3D jaw/odontogram demonstration gives Dontalist a recognizable product differentiator.
- The implant breakdown communicates a real visual capability more persuasively than a generic feature claim.
- The scheduling demo makes the product feel operational rather than purely visual.
- The three application screenshots (Today, patient file and patient list) provide tangible product proof.
- The Chart → Plan → Treat → Bill sequence explains how the clinical and administrative workflow connects.
- The clinic roles/permissions section communicates that the software is intended for an actual clinic team.
- The ecosystem section already distinguishes “Available now” from “Planned”.
- The copy explicitly identifies demo patients as made-up and tells visitors that demo actions are not saved. Preserve that transparency.

### Homepage — what needs finishing

**A. The first screen over-indexes on the 3D feature and under-explains the product.**

The headline is strong, but the supporting copy primarily describes the 3D odontogram. A first-time visitor could still leave without understanding that Dontalist is a dental practice management system with patient records, appointments, treatment planning and billing.

Keep the headline. Add a plain-language product descriptor immediately alongside it.

Suggested English direction (verify every capability against the currently available app before publishing):

> **Dental practice management software, built around a real 3D odontogram.**  
> Manage patient records, appointments, clinical charting, treatment plans and billing in one clinic workspace.

This is a direction to refine, not permission to claim a feature that is unfinished or unavailable in production. Produce an equivalent, natural French version; do not translate word-for-word if the result sounds unnatural to French-speaking dental professionals.

**B. The hero's primary action sends the wrong audience to the partnership form.**

Current hero copy uses “Become a Dontalist” as the primary CTA and routes it to the partnership inquiry. The header already has “Open Dontalist”, but the first-screen journey should not make a dentist who simply wants the software infer that they need to become a partner.

Recommended hierarchy:

- Primary: **Open Dontalist** → `https://app.dontalist.com`
- Secondary: **See how it works** or **Explore the 3D chart** → the relevant homepage section.
- Partnership should remain a clearly separate path in navigation and in a later homepage section.

Do not use “Become a Dontalist” as the generic action for every visitor. Reserve partnership language for people who are actually exploring co-branding, franchise or commercial collaboration.

**C. The homepage has a long sequence of chapters and repetitive “Next:” bars.**

The story format is a strength, but repeated “Next: …” strips can make the site feel like a guided slideshow that the visitor must keep advancing through.

Retain the editorial scroll experience, but reduce mechanical repetition. Use a small number of intentional chapter links where they genuinely help orientation. Do not remove useful information just to make the page shorter.

Recommended content order:

1. **Hero:** what Dontalist is, the 3D differentiator and the two visitor paths.
2. **3D odontogram:** retain the interactive jaw story and clearly label it as a demonstration, not a patient record.
3. **Daily clinic work:** bring the scheduling demo and actual product screenshots together under one clear chapter. Visitors should see the real application early enough that they understand this is usable clinic software.
4. **Clinical workflow:** Chart → Plan → Treat → Bill. Keep the distinction between findings, planned work and completed work clear.
5. **Implant detail:** retain the exploded implant demonstration, but treat it as a deeper technical proof point rather than allowing it to overshadow the main practice-management story. It may remain near the odontogram if the page flow reads better there.
6. **Clinic operations:** roles, permissions, clinic separation and language/device support, but only where each claim is verified.
7. **Wider Dontalist direction:** identify the software as available and other ecosystem components as planned.
8. **Choose a path:** independent software use versus a separate partnership conversation.
9. **Final CTA:** make the software route obvious and retain a secondary partnership route.

The franchise message should not be repeated as a second major sales pitch after the partnerships path has already been explained. Use a concise bridge to the detailed partnership page.

**D. The automatic 3D reel needs proper visitor controls.**

Current implementation advances its story every eight seconds (`REEL_MS = 8000`). Hover and focus temporarily pause it, but there is no explicit persistent pause/restart control. The side navigation hit areas are visually invisible. The hero jaw also continuously rotates when reduced motion is not enabled.

Implement all of the following:

- A visible, keyboard-operable **Pause / Play** control. It must be available to mouse, keyboard, touch and assistive-technology users.
- Visible previous/next controls with clear accessible names.
- Stop automatic rotation when keyboard focus enters the reel.
- Do not automatically restart after keyboard focus leaves; resume only when the visitor explicitly activates Play.
- Keep automatic motion off when `prefers-reduced-motion: reduce` is active.
- Consider making the hero jaw static by default, with a clear user-controlled way to rotate it, or provide a persistent visible pause control for the rotation.
- Do not rely on hover as the only pause mechanism.
- Do not have the screen reader repeatedly announce every automatic slide change. Announce meaningful changes in a way that does not interrupt people reading the page.
- Preserve manual keyboard and touch navigation.

Follow the W3C carousel guidance in the References section.

**E. The scheduling demo needs a keyboard-accessible equivalent.**

The current schedule uses clickable `div.lane` regions to add a demo appointment. A visitor who cannot use a pointer cannot perform that action through the calendar grid.

Keep the visual schedule, but also provide a keyboard-accessible route to add a demo appointment, for example native controls for chair, time and visit type followed by an “Add demo visit” button. Existing visit controls must remain keyboard-operable. Clearly label all demo actions and continue to state that the data is synthetic and not saved.

**F. Check every product claim before publishing.**

Create a small claim-verification checklist before editing copy. In particular, verify:

- The available production capabilities named in the hero and screenshots.
- Whether the 3D chart really supports the stated FDI, Universal and Palmer numbering options.
- The exact behaviour of findings, treatment plans and completed work.
- The six named roles and how their permissions are enforced.
- The claim that permissions are enforced on every server request.
- The claim that records are isolated between clinics at the data layer.
- Invoice numbering and whether an issued invoice can actually be edited.
- Any statement about WhatsApp messages being prepared or sent.
- Which functions are currently available to a live clinic, versus demo-only or in development.

Do not expose internal database technology in public copy. Explain the user-facing result, not the backend implementation. If a claim cannot be verified from code, tests and the current production app, soften it or remove it.

### About page — what is already working

Keep the restrained structure:

- The page is direct and does not invent a founder story.
- It separates what is available from what is planned.
- It includes concrete operational facts rather than vague slogans.
- It gives credit for third-party 3D, software and typeface work.
- Its horizontal rules and integrated content structure are consistent with the Cloudflare-inspired design direction.

### About page — what needs finishing

**A. Give the page a real company narrative.**

The current introduction—“Dontalist builds software for dental clinics, and the services and partnerships that can grow around it.”—is accurate but generic.

The About page should answer:

- Why is Dontalist being built?
- What part of the dental clinic experience does it want to improve?
- What is the product today?
- What is the longer-term ecosystem ambition?
- What is deliberately not available yet?

Use an honest, grounded narrative. Do not fabricate founders, company history, milestones, customer counts, clinic results, team members or an origin story.

Suggested narrative direction (owner approval required):

> Dontalist is being built around the work of running a dental clinic. The starting point is practice-management software that brings the patient record, clinical charting and day-to-day clinic workflow into one place. The longer-term ambition is to build services and partnerships around the clinic, beyond the software itself. Those wider services are still in development and will remain clearly identified as planned until they are available.

The owner should confirm the exact “why” and long-term ambition before this becomes final copy. Do not present the suggested paragraph as a verified founder statement.

**B. Make the availability wording precise.**

Change “The software is open” to **“The software is available today”** or an equivalent phrase. “Open” could be misunderstood as meaning open-source.

Retain the available/planned distinction, but:

- Name only functions a clinic can actually use today.
- Keep websites, search visibility, branding, networking and growth support labelled as planned if they are not operating services.
- Do not promise dates, patient acquisition, revenue, rankings or business outcomes.
- Keep the same availability wording consistent with the homepage and partnerships page.

**C. Reframe “How it is built” as a short set of product principles/facts.**

The current facts—one account per clinic location, payments are recorded rather than collected online, and English/French support—may be useful, but they currently read like documentation.

Keep only the facts that help visitors understand Dontalist's approach. Use clear labels such as “Clinic ownership and access”, “Payment recording” and “Languages”, or a similarly simple structure. Do not inflate these into invented corporate values.

**D. Add clear next steps for both audiences.**

The About page currently points visitors to the partnership inquiry. Add a direct route to open the software as well.

The page should support:
- A dentist or clinic that simply wants to use Dontalist.
- A clinic or business that wants to discuss a deeper partnership.

Do not force software-only visitors into a partnership form.

**E. Keep attributions accessible, but do not let them dominate the company story.**

Keep a dedicated “Credits and third-party assets” section or anchor near the end of the About page. Do not delete it or obscure it. Each asset entry must identify the original creator/source, the exact licence, a link to the source and licence, and the modifications made where relevant.

There is a material licensing discrepancy that must be investigated before launch; see the **P0 release blocker** below.

**F. Add About-page metadata.**

The About component currently does not call the shared `Seo` service, unlike the homepage. Add separate English and French SEO metadata and call the shared service with the About route path.

Suggested direction (refine against the final copy):

- EN title: `About Dontalist | Dental Practice Management Software`
- EN description: `Learn what Dontalist is building: dental practice management software available today and a wider dental-services ecosystem in development.`
- FR title and description: write equivalent natural French metadata.

Do not use the same title or description for both languages. Keep the visible page heading, metadata and primary page content consistent.

---

## 4. P0 release blocker — third-party 3D asset licensing

**Do not mark this issue complete by changing the wording alone.**

The current About page states that the teeth derive from the ToothFairy3 dataset and identifies the licence as **CC BY-SA 4.0**.

The official ToothFairy3 dataset page currently says its training dataset is available under a **CC-BY-NC-SA** licence. The Creative Commons BY-NC-SA terms include a NonCommercial condition and a ShareAlike condition; CC BY-SA does not include the NonCommercial element. This is materially different. The dataset page's exact licence version and the licence accompanying the exact downloaded case must still be checked; do not assume a version solely from the general Creative Commons reference link below.

The current About page also describes the implant, abutment and screw as “free-to-use” models but does not identify the creator, source page or exact licence.

Required actions:

1. Verify that the exact source dataset and case used for the tooth meshes really are ToothFairy3 case `F_026`.
2. Inspect the downloaded dataset's own licence/readme/metadata, not only the public summary page.
3. Verify whether the derived meshes are adaptations of the licensed dataset and what licence/permissions apply to the intended commercial product and public website.
4. Do not assume that changing the attribution from CC BY-SA to CC BY-NC-SA resolves commercial-use permission.
5. Obtain written permission that explicitly covers the intended use, or replace the affected assets with assets that are demonstrably cleared for commercial use.
6. Identify the original creator, source URL and exact licence for the implant, abutment and screw models. “Free to use” is not a licence name.
7. Keep evidence of permission/licence and the modifications made.
8. Update the English and French attribution text only after the rights are established.

**Until verified, mark this item BLOCKED and do not claim the assets are commercially cleared.** Do not silently remove attribution or invent a licence. This is a release/legal review issue, not a copyediting issue. Obtain qualified legal advice if the intended commercial use remains unclear.

---

## 5. Shared header, footer and navigation

The header already provides a direct “Open Dontalist” route and a separate partnership action. Preserve the minimal navigation structure.

The footer currently has Explore, Product and Talk to us groups, plus Attributions. It does not include the required Dontalist social accounts.

Add these official profiles:

- X: `https://x.com/dontalist`
- Facebook: `https://www.facebook.com/dontalist`
- Instagram: `https://www.instagram.com/dontalist`
- YouTube: `https://www.youtube.com/@dontalist`
- TikTok: `https://www.tiktok.com/@dontalist`

Use accessible, recognizable icons with accessible names; do not make icons the only way a screen-reader user can identify the destination. Keep the footer integrated and border-led—no floating social card or oversized decorative panel.

Also review:

- The footer's tagline: it should describe Dontalist's actual product and direction, not just use aspirational marketing language.
- “Become a Dontalist”: ensure its destination and context are specifically partnership-related.
- The direct product link should remain easy to find.
- Only link Privacy, Terms, support or contact pages if real, accurate destinations exist. Do not invent legal pages or claim certifications/compliance that have not been established.

---

## 6. SEO and metadata finalization

The shared `Seo` service updates title, description, Open Graph fields, canonical and English/French alternate links. Use it consistently rather than creating page-specific SEO mechanisms.

Required checks:

1. Homepage and About each have a unique, descriptive title and meta description in both languages.
2. About invokes the shared SEO service; currently it does not.
3. The `<title>`, visible H1, language and primary page content agree.
4. Canonical URLs resolve to the correct language-specific page.
5. Each EN/FR page lists itself and the other language as reciprocal `hreflang` alternates.
6. Consider `x-default` only if the root language chooser is intentionally the fallback; do not add it blindly.
7. Verify the language attribute is correct on each route.
8. Verify Open Graph and social-sharing previews in both languages.
9. Check that the Open Graph image URL actually exists and returns HTTP 200.
10. The current SEO service points `og:image` to `${SITE_URL}/og.jpg`, but the reviewed `site/public` tree contains no `og.jpg`. Treat this as a likely missing asset until the deployed URL is verified. Add a real, properly sized Dontalist share image or point to a real existing image; do not leave a broken URL.
11. Check robots and sitemap availability, indexing directives and the final canonical URL strategy. Do not invent a sitemap or `robots.txt` result.
12. Do not keyword-stuff page titles or descriptions. Make them concise, unique and accurate.

Suggested title direction:

- Homepage: `Dontalist | Dental Practice Management Software`
- About: `About Dontalist | Building Tools for Dental Clinics`

The exact final wording should match the actual page copy and the primary language of each page.

---

## 7. Accessibility, interaction and responsive QA

Use **WCAG 2.2 AA as the audit reference** for this finalization pass. Do not claim the site conforms unless the full required evaluation has been performed.

Minimum checks:

- Text contrast: 4.5:1 for normal text and 3:1 for large text.
- Important control boundaries and focus indicators: verify non-text contrast and visible focus.
- All navigation, settings, menu, carousel/reel and demo controls work by keyboard.
- Focus order follows the visual and reading order.
- The moving reel has a visible pause/restart control, previous/next controls and does not restart automatically after keyboard focus leaves.
- Reduced-motion preference disables non-essential autoplay and motion.
- The 3D jaw has a keyboard-accessible alternative to pointer-only rotation or a meaningful static description and accessible controls.
- The schedule demo has a keyboard-accessible way to add and advance a demo appointment.
- The 3D canvas labels and screenshot alt text describe the information accurately; decorative visuals are not announced unnecessarily.
- Status meaning is not conveyed by colour alone. “Available” and “Planned” must remain readable as text.
- No automatically changing region repeatedly interrupts screen-reader reading.
- The mobile navigation exposes its expanded/collapsed state and remains operable without a pointer.
- All new controls have accessible names, clear states and visible focus.
- Keep the project input convention: placeholders inside inputs, no floating labels, and accessible names still present.

Test at minimum:

| Viewport | Purpose |
|---|---|
| 1440 × 900 | Desktop layout and hero hierarchy |
| 1280 × 800 | Common laptop size |
| 1024 × 768 | Small desktop/tablet transition |
| 768 × 1024 | Tablet portrait |
| 390 × 844 | Modern mobile |
| 360 × 800 | Narrow mobile |

Run the pages in light, dark and system theme. Test reduced motion enabled and disabled. Verify WebGL failure/fallback behaviour, slow loading, scroll position for anchored sections, and that 3D models do not cause layout shifts or block the main message.

---

## 8. Recommended execution order

### Milestone 1 — Verify claims and resolve release blockers

- Build a claim-to-evidence checklist from the current copy.
- Investigate the ToothFairy3 and implant model licences.
- Mark any unverified claim or licence as blocked; do not fabricate a resolution.
- Verify actual production features and the destination of every primary CTA.

### Milestone 2 — Fix the homepage's product explanation and visitor routes

- Keep the current H1.
- Add a plain-language description of the full software.
- Change the hero primary action to the direct product route.
- Make partnership a distinct secondary path.
- Ensure the first screen tells a new visitor what the product is before they need to scroll.

### Milestone 3 — Fix interaction and accessibility

- Add proper visible reel controls and persistent pause/restart behaviour.
- Stop autoplay on keyboard focus and respect reduced motion.
- Address continuous hero-jaw rotation.
- Add a keyboard path to the scheduling demo.
- Verify focus, semantics, labels, alt text and contrast.

### Milestone 4 — Refine the homepage narrative

- Reorder or group content as described above.
- Keep the 3D odontogram and implant demonstration.
- Bring real application screenshots and daily clinic operations into a clear product chapter.
- Reduce repetitive “Next:” bars and duplicated franchise messaging.
- Keep available/planned status precise.

### Milestone 5 — Finalize the About page

- Write and approve the purpose/vision narrative without inventing company history.
- Reframe “The software is open”.
- Retain concise, verified product principles/facts.
- Add both software and partnership routes.
- Correct and complete asset attributions after licence clearance.
- Add EN/FR SEO metadata through the shared service.

### Milestone 6 — Finish shared footer and SEO assets

- Add all five official social links.
- Refine footer wording and hierarchy.
- Fix/verify the Open Graph image asset.
- Verify canonical, `hreflang`, page language, share previews, sitemap and robots handling.

### Milestone 7 — Verify and report

- Run the production build and relevant automated checks.
- Test both pages in both languages, all themes and the viewport matrix.
- Test with keyboard only and reduced motion enabled.
- Inspect browser console, network failures, broken images, missing fonts/models and failed links.
- Capture final screenshots for desktop, tablet and mobile.
- Update the task tracker only for work actually completed and tested.
- Commit once for this coherent finalization milestone, following the project's normal workflow.
- Report completed, verified, blocked and not-tested items separately.

---

## 9. Acceptance criteria

Do not consider the homepage and About page finalized until all applicable items are true:

### Homepage
- [ ] A first-time visitor can tell Dontalist is dental practice management software without scrolling.
- [ ] The 3D odontogram is still the distinctive visual differentiator.
- [ ] The full product scope is clear and all named capabilities are verified as currently available.
- [ ] The first-screen primary CTA opens the product; partnership is a separate route.
- [ ] Actual product screenshots appear early enough and synthetic data is clearly disclosed.
- [ ] The clinic workflow is easy to understand.
- [ ] The implant feature is retained without overwhelming the main product story.
- [ ] Ecosystem components are accurately labelled Available or Planned.
- [ ] Repetitive chapter links and duplicated franchise copy are reduced.
- [ ] The reel and 3D scene provide clear visitor control and respect reduced motion.
- [ ] The schedule demonstration can be operated without a pointer.

### About
- [ ] The page explains why Dontalist is being built and where it is going.
- [ ] Company facts, history and claims are not invented.
- [ ] Available and planned capabilities are separated clearly.
- [ ] The copy does not read like a second product-feature page.
- [ ] Visitors can open the software or explore partnerships.
- [ ] EN/FR metadata is present and unique.
- [ ] Third-party asset credits are accurate and supported by licence evidence.
- [ ] The ToothFairy3 and implant-model rights issue is resolved or explicitly remains a release blocker.

### Shared website quality
- [ ] All five social profiles are in the footer with accessible names.
- [ ] The design remains Cloudflare-inspired, border-led and free of floating-card-heavy layouts.
- [ ] Desktop, tablet and mobile screenshots have been reviewed.
- [ ] Light, dark and system themes work.
- [ ] Keyboard and reduced-motion tests have been performed.
- [ ] SEO canonical, hreflang, Open Graph image and metadata have been verified in the built/deployed output.
- [ ] No placeholder copy, broken destination, invented claim or unverified licence remains.

## 10. Do not do

- Do not redesign the entire website from scratch.
- Do not remove the 3D jaw or implant work simply to make the page shorter.
- Do not turn sections into floating cards, nested cards or generic dashboard tiles.
- Do not invent testimonials, clinics, customer metrics, results, team members, founder history, company milestones, legal policies or certifications.
- Do not claim planned services are already available.
- Do not silently change dataset/model licensing language to make it appear commercially cleared.
- Do not add online-payment, patient-portal, AI-diagnosis or other capabilities unless they are verified in the product.
- Do not add large dependencies or rewrite the shared shell/SEO system unnecessarily.
- Do not claim accessibility, SEO, build or browser tests passed unless they were actually run.
- Do not deploy or change production infrastructure as part of this task unless separately requested.

---

## 11. Research references and why they matter

These sources informed the recommendations. Use them as guidance, not as a reason to copy another company's design or marketing claims.

### Homepage information architecture and conversion

- [Nielsen Norman Group — Homepage Design: 5 Fundamental Principles](https://www.nngroup.com/articles/homepage-design-principles/) (2024). Supports clear communication of what the company does, showing representative examples, descriptive action labels and keeping the homepage simple.
- [Nielsen Norman Group — 113 Design Guidelines for Homepage Usability](https://www.nngroup.com/articles/113-design-guidelines-homepage-usability/). Supports clear company information, predictable navigation and helping visitors understand what lies behind a link.
- [Dentally — Dental Software](https://www.dentally.com/en-gb/). Useful category reference: it identifies the product as dental software, then groups capabilities into clinical, practice administration and patient experience.
- [Curve Dental](https://www.curvedental.com/). Useful category reference: it connects scheduling, patient engagement, treatment planning, billing and reporting to the real work of a practice. Do not copy its performance statistics or claims.

### About-page purpose, trust and transparency

- [Nielsen Norman Group — “About Us” Information on Websites](https://www.nngroup.com/articles/about-us-information-on-websites/) (2019). Research findings emphasize clear purpose, authenticity, plain language and transparent company information. Dontalist should be honest about its current stage rather than inventing a polished corporate history.

### Motion, carousels and accessibility

- [W3C — Carousel Tutorial](https://www.w3.org/WAI/tutorials/carousels/). Explains that carousel movement must be pausable, navigation must work by keyboard and changes should be communicated appropriately.
- [W3C — WAI-ARIA Carousel Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/). Recommends previous/next controls and, for auto-rotating carousels, a persistent stop/restart button; rotation stops when keyboard focus enters and does not resume until explicitly requested.
- [W3C — WCAG 2.2.2: Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide). Relevant to automatically moving or updating content that runs alongside other page content.
- [W3C — WCAG 2.3.3: Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions). Supports respecting motion preferences and avoiding unnecessary motion.
- [W3C — WCAG 1.4.3: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum).
- [W3C — WCAG 1.4.11: Non-text Contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast).

### Search snippets, titles and multilingual SEO

- [Google Search Central — Influencing Your Title Links](https://developers.google.com/search/docs/appearance/title-link). Recommends unique, descriptive, concise titles that match the visible page and its language.
- [Google Search Central — Control Your Snippets](https://developers.google.com/search/docs/appearance/snippet). Explains how snippets are generated and why each important page should have its own useful meta description.
- [Google Search Central — Localized Versions of Your Pages](https://developers.google.com/search/docs/specialty/international/localized-versions). Requires reciprocal alternate-language references for the language versions being declared and describes when `x-default` is useful.

### Licensing — must be checked, not treated as a copywriting detail

- [Official ToothFairy3 dataset page](https://toothfairy3.grand-challenge.org/dataset/). The page currently states that the training dataset is available under a CC-BY-NC-SA licence.
- [Creative Commons — Attribution-NonCommercial-ShareAlike 4.0 deed](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.en). Explains the Attribution, NonCommercial and ShareAlike conditions.
- [Creative Commons — CC BY-SA 4.0 deed](https://creativecommons.org/licenses/by-sa/4.0/). Shows that CC BY-SA does not include the NonCommercial element. The two licences are not interchangeable.

---

## 12. Repository files to inspect

Use the latest branch contents, not an old local copy.

- `site/src/app/pages/home.html`
- `site/src/app/pages/home.ts`
- `site/src/app/copy/home.ts`
- `site/src/app/pages/about.ts`
- `site/src/app/layout/shell.html`
- `site/src/app/layout/shell.ts`
- `site/src/app/copy/shell.ts`
- `site/src/app/core/seo.ts`
- `site/src/app/core/site.ts`
- `site/src/app/layout/jaw.ts`
- `site/src/app/three/jaw-scene.ts`
- `site/src/app/layout/implant.ts`
- `site/src/app/three/implant-scene.ts`
- `site/src/app/layout/schedule-demo.ts`
- `site/src/app/layout/screen.ts`
- `site/src/styles.css`
- `site/src/index.html`
- `site/public/`

Useful source locations in the reviewed branch:

- [Homepage template](https://github.com/marvenpiadri/dental/blob/feat/dontalist-site/site/src/app/pages/home.html)
- [Homepage behaviour](https://github.com/marvenpiadri/dental/blob/feat/dontalist-site/site/src/app/pages/home.ts)
- [Homepage English/French copy](https://github.com/marvenpiadri/dental/blob/feat/dontalist-site/site/src/app/copy/home.ts)
- [About page](https://github.com/marvenpiadri/dental/blob/feat/dontalist-site/site/src/app/pages/about.ts)
- [Shared shell/footer](https://github.com/marvenpiadri/dental/blob/feat/dontalist-site/site/src/app/layout/shell.html)
- [SEO helper](https://github.com/marvenpiadri/dental/blob/feat/dontalist-site/site/src/app/core/seo.ts)
- [Global styles](https://github.com/marvenpiadri/dental/blob/feat/dontalist-site/site/src/styles.css)

**Final instruction:** Finish the current design; do not start a new design. Preserve the Dontalist identity, explain the product more clearly, make the About page more meaningful, remove friction from the visitor journey, correct accessibility and SEO gaps, and resolve the third-party asset rights issue before claiming the site is ready for commercial launch.
