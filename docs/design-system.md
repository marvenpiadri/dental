# Dontalist UI Design System — Cloudflare as the Visual Reference

This document defines Dontalist's UI design rules. These are **mandatory constraints**, not optional inspiration. Every UI change must follow this document unless a specific exception is explicitly requested.

## 1. Primary visual reference: Cloudflare

**Cloudflare is Dontalist's explicit visual benchmark for interface design.**

Use these references when designing, reviewing or implementing UI:

- Cloudflare main website: https://www.cloudflare.com/
- Cloudflare dashboard: https://dash.cloudflare.com/
- Cloudflare Developers documentation: https://developers.cloudflare.com/
- Cloudflare's documentation style guide: https://developers.cloudflare.com/style-guide/

Use Cloudflare as a reference for its restrained, structured, technical visual language: deliberate borders, clear hierarchy, disciplined spacing, clean typography, purposeful surfaces and functional layouts.

Do **not** blindly copy Cloudflare's brand, exact assets, logo, product copy or proprietary elements. Dontalist must remain recognizably Dontalist. Reproduce the design principles and patterns—not their branding.

When a visual decision is unclear, inspect the references above rather than defaulting to generic AI-generated SaaS design.

## 2. Strong preference: integrated layouts, NOT floating cards

I strongly dislike floating-card-based UI.

Do not use detached cards as the default method of organizing page content. Dontalist pages should feel structured and integrated into the page, not like collections of boxes floating above a background.

### Avoid
- Wrapping every section, statistic, form, table or content block in a separate card.
- Card grids as the default layout for ordinary page content.
- Nested cards or cards inside cards.
- Excessive shadows or elevation effects that make content appear to float.
- Decorative, disconnected white boxes placed over a page background.
- Using a card simply because an AI-generated template commonly does so.
- Excessive rounding of containers and controls.
- Making every component look like a separate tile.

### Prefer
- Content flowing naturally within the page's structure.
- Clear page sections and meaningful grouping.
- Consistent borders, separators and subtle surface changes to establish hierarchy.
- Inline content, tables, lists, compact rows and integrated form layouts where appropriate.
- Panels only when they serve a real functional or structural purpose.
- Layouts that feel like a cohesive application rather than a collection of floating widgets.

Cards and distinct panels are permitted only when they genuinely improve the experience—for example, a dialog, a distinct interactive region, a selectable item or a component that requires isolation. These are exceptions, not the default.

**Before enclosing content in a card, consider whether the content can be structured directly in the page instead.**

## 3. Borders are a defining part of the UI

Borders are one of the defining characteristics of Dontalist's design language.

- Maintain consistent border thickness and treatment.
- Use restrained, theme-aware border colors.
- Use borders to establish structure and separation.
- Apply consistent border conventions across tables, panels, inputs, navigation, dialogs, menus and sections.
- Avoid random border styles or radii between pages.
- Do not replace structure with heavy shadows.
- Use surface contrast and separators deliberately.

Inspect and reuse the existing Dontalist border tokens and conventions. Do not create a competing border system.

## 4. Surface hierarchy and page structure

- Favor a restrained and purposeful surface hierarchy.
- Keep content integrated into the page where possible.
- Use backgrounds to distinguish meaningful regions, not to decorate everything.
- Avoid excessive elevation, shadows and overlapping layers.
- Avoid unnecessarily nested containers.
- Do not waste space with oversized padding or empty decorative regions.
- Make information easy to scan without making the interface visually noisy.

## 5. Typography

- Use the project's established typography and scale.
- Maintain clear hierarchy without oversized headings.
- Avoid oversized dashboard titles and decorative text.
- Use typography, spacing, alignment and borders to communicate hierarchy.
- Prioritize readability and efficient use of space.

## 6. Spacing, sizing and alignment

- Follow consistent spacing conventions and existing tokens.
- Keep spacing purposeful and proportionate.
- Avoid excessive whitespace that reduces useful information density.
- Align related elements carefully.
- Keep page gutters, section spacing, control sizes and table density consistent across pages.
- Do not invent a new spacing scale for an isolated feature.

## 7. Controls and inputs

- Placeholders belong **inside inputs**.
- Do not use floating labels or labels positioned over/above inputs as a visual pattern.
- Maintain accessible names and semantic labeling even when using placeholders.
- Use consistent control heights, border styles, radii and spacing.
- Avoid excessive pill-shaped buttons and controls.
- Use clear disabled, focus, hover, loading, error and success states.
- Keep forms practical and compact.

## 8. Color and decoration

- Use the existing Dontalist color system and theme tokens.
- Keep accent colors purposeful and restrained.
- Avoid unnecessary gradients, decorative blobs, glow effects and ornamental graphics.
- Do not add random colors to make a page look more exciting.
- Avoid using color alone to convey important information.
- Do not introduce a new palette without a clear reason and consistency with the application.

## 9. Icons and visual embellishments

- Use icons only when they improve recognition, navigation or functionality.
- Avoid icons on every heading or in every container.
- Avoid emoji as UI decoration.
- Use consistent icon sizing and style.
- Avoid unnecessary animations and motion.

## 10. Light and dark themes

Every new or modified UI must be verified in both light and dark themes.

- Reuse theme tokens rather than hardcoding colors.
- Maintain readable text and adequate contrast.
- Check borders, surfaces, inputs, tables, dialogs, menus, charts, status indicators and empty states.
- Avoid surfaces or borders that disappear in one theme.
- Preserve the same underlying visual identity in both themes.

## 11. Responsive design and accessibility

- Verify desktop and tablet layouts as appropriate. Phone layouts are out of scope until the phone app work begins (owner decision, 30 Nov 2026).
- Avoid overflow, cramped controls and broken page structure.
- Maintain keyboard navigation and visible focus states.
- Use accessible names and semantic HTML.
- Ensure touch targets and control behavior are practical on mobile.
- Do not sacrifice accessibility to achieve a visual reference.

## 12. Reuse the existing Dontalist design system

Before implementing or modifying any UI:

1. Inspect existing pages, shared components, styles, design tokens and layout conventions.
2. Identify how borders, surfaces, typography, spacing, radii, buttons, inputs, tables and navigation are already implemented.
3. Reuse shared components and tokens wherever possible.
4. Avoid introducing new conventions without a genuine need.
5. Ensure the changed page fits the rest of Dontalist.
6. Do not make isolated design decisions that cause visual inconsistency elsewhere.

## 13. Prohibited generic AI UI patterns

Do not default to:
- Floating-card-heavy dashboards.
- Nested cards.
- Excessive rounded rectangles.
- Excessive drop shadows.
- Gradients used as decoration.
- Giant page headings.
- Decorative blobs and gratuitous illustrations.
- Excessive pill buttons.
- Excessive icons.
- Unnecessary animations.
- Random accent colors.
- Overly spacious layouts that waste screen space.
- A new visual style on every page.

## 14. Mandatory UI review before declaring a task complete

For each UI task:

- Compare the implementation against the existing Dontalist UI and the Cloudflare references.
- Confirm that the page is not built from unnecessary floating cards.
- Verify border, surface, typography, spacing and control consistency.
- Verify light and dark themes.
- Check responsive behavior.
- Check relevant functionality and accessibility.
- Remove visual clutter and unnecessary decoration.
- Fix regressions before declaring completion.

## 15. The governing principle

**Cloudflare is the explicit visual reference for Dontalist's interface design.**

Dontalist should feel clean, structured, restrained, technical and consistent—with deliberate borders and integrated layouts.

The default is **not** floating cards. The default is **not** generic AI-generated SaaS UI.

When uncertain, inspect the Cloudflare references, inspect Dontalist's existing UI, and follow the established design system. Do not invent a new visual direction.
