# Dontalist Settings — Product and Implementation Redesign

**Status:** Implementation brief  
**Scope:** The authenticated application's Settings area, clinic profile, location data, Google Maps location workflow, and WhatsApp Business connection.  
**Primary reference:** Cloudflare Dashboard at https://dash.cloudflare.com/  
**Important:** This is a refactor of the existing finished Dontalist product. Do not invent new clinic-management modules, change clinical workflows, or redesign unrelated application areas.

---

## 1. Product intent

The current Settings experience feels like a collection of generic forms that have been placed inside cards and grids. That is not the intended product.

Settings must become a coherent **clinic configuration workspace**. It should explain what is being configured, show how the information fits together, and make the effect of each change visible.

The clinic profile is not a database editor. It is the editable source of the clinic's public identity and presence. It should feel like editing the actual clinic page while seeing a live preview of the result.

The design should communicate control, clarity, and operational competence. Do not wrap unrelated controls in cards merely to make the page look organized.

## 2. Cloudflare Dashboard design direction

Study the current Cloudflare dashboard at https://dash.cloudflare.com/ and use its settings experience as the interaction and layout reference. Do not copy Cloudflare branding, colors, icons, or product terminology.

Adopt these patterns:

- A stable settings shell with a clear vertical navigation hierarchy.
- Settings grouped by the resource or task they affect, not by implementation convenience.
- A clear page title and short explanation at the top of each settings page.
- Settings presented as vertically stacked sections and rows, separated by subtle dividers.
- Each setting has a clear name, concise explanation, and an appropriately sized control.
- Controls are aligned consistently; on wide screens, descriptions and controls may sit in columns within a row. On narrow screens they stack.
- Use inline status, helper text, confirmation, and validation close to the setting they describe.
- Keep the content in a readable single main column. Avoid dashboard tile layouts.
- Avoid floating cards, decorative panels, excessive rounded containers, and nested cards.
- Use whitespace and dividers for hierarchy instead of boxes.
- Keep navigation persistent and predictable. A user must always know which settings category they are in and how to return.
- Put settings close to the feature or resource they affect. Do not create duplicate entry points for the same setting.

Cloudflare references:
- https://developers.cloudflare.com/fundamentals/concepts/accounts-and-zones/
- https://developers.cloudflare.com/fundamentals/user-profiles/customize-account/
- https://developers.cloudflare.com/changelog/post/new-cloudflare-one-navigation-and-product-experience/

This is a design reference, not a request to reproduce Cloudflare pixel-for-pixel.

## 3. Current repository audit — problems that must be corrected

The current implementation was inspected in these files:

- `src/app/denteus/setup/clinic-setup.component.ts`
- `src/app/denteus/setup/clinic-setup.component.html`
- `src/app/denteus/setup/clinic-setup.component.css`
- `src/app/denteus/setup/clinic-profile.component.ts`
- `src/app/denteus/setup/clinic-profile.component.html`
- `src/app/denteus/setup/clinic-profile.component.css`
- `src/app/denteus/setup/location-settings.component.ts`
- `src/app/denteus/setup/integrations-settings.component.ts`
- `src/app/denteus/models/dental.models.ts`
- `src/app/core/api/clinic-api.service.ts`
- `src/app/denteus/services/maps.service.ts`
- `src/app/denteus/rules/maps-link.ts`
- `src/maps-link.server.ts`
- `src/server.ts`

### 3.1 Settings navigation is fragmented

The current categories include Clinic, Regional, Financial, Integrations, Team, Operations, Clinical, Notifications, and Appearance. The category list is separate from the actual screen list, and some categories lead to one screen while others contain multiple screens.

The current pages then render their content in repeated `.card`, `.grid`, and `.pages-grid` structures. The Clinic Profile page is especially form-oriented: public profile, identity, contact, location, URL, operations, and images are separate card sections.

Refactor the navigation and page hierarchy as one intentional settings information architecture. Do not preserve categories just because they already exist. Do not merge unrelated settings merely to reduce the number of links.

### 3.2 Location is configured in more than one place

There is a dedicated Location Settings screen, but Clinic Profile also contains a Location section and a Google Maps link importer. This creates two entry points for related information and makes it unclear which one is authoritative.

The current data model also repeats location-related properties:

- `ClinicLocation` has `address`, `countryCode`, `city`, `postalCode`, `timezone`, and `currency`.
- `ClinicProfile` also declares `countryCode`, `country`, and `city`, as well as `lat`, `lng`, and `placeId`.
- The `ClinicApi` adapter's `SETTINGS` whitelist contains `countryCode`, `city`, and `website`.
- Its `PROFILE` whitelist also contains `countryCode`, `city`, and `website`.
- The clinic profile editor reads public location values from `clinic.profile`, while the regional editor reads country and city from the clinic record.

This is a source-of-truth problem, not just a visual duplication. The map importer currently moves some values between these two objects, which makes it possible for the editor, publish validation, and regional settings to disagree.

There is also a concrete consistency defect to investigate and fix: `ClinicProfileComponent.commitWithPlace()` strips `country`, `countryCode`, and `city` from the profile before saving them to the clinic record, while the same component's `p()`, `path()`, and `publishProblems()` read those values from `clinic.profile`. After a Maps import, the canonical clinic record can therefore contain location values while the profile editor and publish checks still see them as missing. The new joined profile view model must read these values from the canonical clinic location.

**Required outcome:** one canonical clinic location record. Country, city, address, postal code, coordinates, Google Place ID, and map-related metadata must be saved once. The public profile must reference and display this same location; it must not maintain a second copy of the same fields.

Keep genuinely different concepts separate:
- The clinic's internal/legal name and public display name may differ.
- The clinic's operational contact details and public messaging contact may differ where the product requires that distinction.
- Public profile content such as description, specialties, services, social links, gallery, slug, and publication state belongs to the public profile.
- Physical address and map coordinates do not belong in a second profile-specific location record.

Do not delete or overwrite existing customer data. Inspect the active backend schema and existing records, define a safe migration/backfill, and preserve compatibility until all reads and writes use the canonical source.

**Backend boundary:** this repository's `ClinicApi` calls a separate API service through `/clinic` and `/clinic/profile`. The API/database implementation is not contained in this repository. Do not pretend a frontend-only change has consolidated SQL storage. Identify the actual backend repository/service and coordinate the schema migration there. If that code is not available, report the exact backend work still required rather than fabricating a migration.

### 3.3 Clinic Profile must become a live editable preview

The current Clinic Profile is a set of raw inputs. A separate `/preview` route exists, but the editor does not feel like the actual public clinic page.

Redesign it as an editable representation of the public clinic profile:

- Render the clinic identity, contact details, location, opening information, services/specialties, images, and public presentation in the same visual order and structure as the public clinic page.
- Make editable areas obvious but restrained. Use inline edit controls, edit actions, or directly editable fields in context.
- Keep a live preview that updates as values change.
- Do not make the user upload the same logo, image, or location data twice.
- The preview and public page must consume the same canonical clinic/profile view model.
- Keep publication status, publish requirements, URL/slug management, and preview/publish actions accessible without turning the page into a raw configuration dump.
- Preserve useful SEO fields and publication behavior.
- Use real clinic data only. Do not generate placeholder claims, ratings, testimonials, or fabricated clinic content.
- Do not turn the entire profile into a collection of cards. It should read like one coherent page.

A dentist or clinic owner should recognize the result as their clinic's actual public presence, not a settings form that happens to contain profile fields.

### 3.4 Google Maps import is broken for the supplied share.google URL

The supplied example is:

`https://share.google/k1WrMipGL1SyqbLt9`

The current parser in `src/app/denteus/rules/maps-link.ts` does not allow the `share.google` host in `isMapsHost()`, and `isShortLink()` does not classify it as a short link. The server redirect follower in `src/maps-link.server.ts` rejects hosts that are not on that allow-list before following redirects. Therefore this URL is rejected before it can resolve to the underlying Google Maps location.

Fix this properly:

- Support the official `share.google` short-link host in the parser and server redirect allow-list.
- Continue to allow only HTTPS and explicitly approved Google-owned hosts.
- Follow redirects safely with a strict hop limit, timeout, and host validation on every hop. Do not create an open redirect or general-purpose URL fetcher.
- Parse the resolved Maps URL for place ID, coordinates, and place name where available.
- Resolve the formatted address and address components server-side when the configured server key is available.
- Handle invalid links, unsupported links, timeouts, rate limits, and missing Google configuration with useful messages.
- Add unit tests for `share.google`, `maps.app.goo.gl`, standard Google Maps URLs, malformed URLs, non-Google hosts, redirect chains, and missing coordinates.

The current map section only provides a link to open Google Maps; it does not render a real map preview. Add a real, visible map preview with a marker at the selected clinic location.

Map behavior:
- Search for a clinic/place/address using Google Places autocomplete.
- Selecting a result saves its canonical place ID, coordinates, and address to the single clinic location record.
- Pasting a supported Google Maps share link resolves to the same result and updates the same fields.
- Show the saved address and an interactive map preview together.
- The marker and preview must update when a new place is selected.
- Provide a clear empty state before a location is selected and a useful error state if the map cannot load.
- If the Google Maps browser key is missing or restricted incorrectly, do not show a blank rectangle. Explain the missing configuration and keep manual address entry available.
- Never store Google API secrets in the browser. Browser keys must be restricted by allowed referrers and APIs; server-side geocoding credentials stay server-side.

There is already a `mapsEmbed()` helper in `src/app/denteus/rules/places-rules.ts`, and the app already loads a browser Maps key through the `dontalist-maps-key` meta tag. Review and reuse the existing integration where appropriate rather than creating a second unrelated Maps implementation.

### 3.5 WhatsApp is currently message preparation, not a connected Meta integration

The current settings page exposes WhatsApp message templates and reminder preferences. The current message model comments describe a workflow where staff prepare a message and then send it manually in WhatsApp. The integration registry explicitly says that no external services are connected in this version. There is no visible Meta Business connection flow in the inspected settings UI.

Do not label this as a connected WhatsApp integration merely because message templates exist.

The intended experience is a real **Connect WhatsApp Business** action:

- Show a clear connection panel in the Messaging / WhatsApp settings.
- When disconnected, show what connecting provides and a primary **Connect WhatsApp Business** button.
- Use Meta's supported WhatsApp Business Platform Embedded Signup flow (use the current supported version, not retired v2/v3 instructions).
- Let the clinic owner select or authorize the correct Meta Business Portfolio, WhatsApp Business Account, and business phone number.
- On successful completion, exchange the returned authorization code server-side, validate the selected assets, and securely store the resulting credentials/asset identifiers in the backend.
- Never expose long-lived access tokens or app secrets to browser code or local storage.
- Show actual states: Not connected, Connecting, Connected, Needs attention / expired, and Disconnected.
- When connected, show the linked business/phone number and available actions to test, reconnect, or disconnect.
- Handle cancellation, permission denial, incomplete onboarding, and token/connection failures.
- Keep existing message templates, reminder preferences, and consent rules. Connecting WhatsApp must not silently send messages or bypass patient consent.
- If Meta app configuration, business verification, Tech Provider eligibility, App Review, permissions, or backend credentials are not ready, show a truthful setup-required state. Do not render a dead form or a fake connect button.

Meta references:
- https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/implementation/
- https://www.postman.com/meta/whatsapp-business-platform/collection/du6gzjv/embedded-signup
- https://www.postman.com/meta/whatsapp-business-platform/overview

The current integration registry's `builtIn` label is misleading for WhatsApp if it suggests a live account connection. Separate native message preparation from an external WhatsApp Business Platform connection and make the status truthful.

---

## 4. Required settings information architecture

Rework the settings navigation so it reflects clinic-owner and staff tasks. The exact labels can follow the existing translation system, but the structure must make these distinctions clear:

1. **Clinic profile**
   - Editable public clinic page and live preview.
   - Clinic identity and public presentation.
   - Contact and social links.
   - Public services and specialties.
   - Images/media.
   - Public URL, publication state, and preview.

2. **Location & regional**
   - The only place to set physical clinic location.
   - Country, city, address, postal code.
   - Google Maps place search, share-link import, map preview, coordinates.
   - Time zone, currency, and locale defaults.
   - Changes here update the clinic profile preview automatically.

3. **Practice**
   - Legal/business details used on invoices and documents.
   - Payment methods and payment terms.
   - Service/procedure catalogue and prices.
   - Opening hours, dentists, chairs, and appointment durations.

4. **People & access**
   - Team members, roles, and permissions.
   - Preserve the existing permission model. Do not weaken authorization to make the UI easier.

5. **Clinical configuration**
   - Medication library.
   - Allergy library.
   - Prescription configuration.
   - Clinical document templates where they genuinely belong.
   - Keep clinical libraries distinct from general workspace preferences.

6. **Messaging & integrations**
   - WhatsApp Business connection and connection status.
   - Message templates and reminder preferences.
   - Other integrations only when they are real, available, and actionable.
   - Do not show planned integrations as if they can be configured today.

7. **Workspace preferences**
   - Appearance and language.
   - Navigation visibility and other genuine user/workspace preferences.
   - Distinguish personal preferences from clinic-wide settings when their ownership differs.

This is the target conceptual organization. Reuse existing routes/components where sensible, but remove duplicate destinations and duplicate controls.

### Ownership and permission rules

For every setting, identify whether it belongs to:
- The clinic/business (shared clinic-wide setting).
- A physical location (the current product supports one clinic location per account in the inspected client adapter).
- An individual user (language, appearance, personal notification preferences).
- A team member (their own professional profile).
- An external integration connection (OAuth assets and credentials).

Do not store user preferences in the clinic profile. Do not let a user without the required permission edit clinic-wide settings. Keep read-only views useful and explicit.

---

## 5. Visual and interaction rules

- Remove generic grid-based settings layouts. Use vertical sections and setting rows.
- Do not use a grid of cards as the primary Settings interface.
- Avoid decorative icons on every heading unless they carry meaning.
- Use consistent page headings, short explanations, section labels, dividers, and inline validation.
- Use the existing Dontalist design tokens and typography. Do not import Cloudflare's brand palette.
- Keep the visual style restrained, precise, and professional.
- Use compact but comfortable form controls.
- Long settings pages should have a clear hierarchy and useful section navigation.
- On desktop, use a persistent settings navigation and a readable content column. On mobile, collapse navigation into a clear selector/drawer and stack all settings rows.
- Preserve keyboard accessibility, focus indicators, labels, and screen-reader status announcements.
- Autosave behavior must be explicit. Show Saving / Saved / Failed states close to the edited section; never silently discard edits.
- Destructive actions (disconnect, unpublish, delete) require confirmation and explain their effect.
- Do not add arbitrary loading spinners, fake statuses, placeholder charts, empty integration forms, or inert buttons.

## 6. Data and persistence rules

Before changing code, trace every setting from UI to API payload to persisted backend field and back.

Create a source-of-truth matrix covering at least:
- Clinic name and public display name.
- Legal name and tax details.
- Phone, email, WhatsApp number, and website.
- Country, city, address, postal code.
- Latitude, longitude, Google Place ID.
- Time zone and currency.
- Clinic logo, public cover, gallery/media.
- Public profile slug, publication state, and SEO fields.
- WhatsApp connection metadata and secret credentials.

For every field:
1. Define one canonical owner and storage location.
2. Define which screens display it.
3. Define which API endpoint reads/writes it.
4. Define whether it is private, public, or secret.
5. Define any migration needed from legacy duplicates.

No duplicated location data in the clinic settings and public profile persistence. Public profile output should be composed from the canonical clinic record plus genuinely public-only profile fields. Avoid duplicate image uploads: store each media asset once and reference it wherever it is used.

Do not put OAuth tokens, Meta app secrets, or server-only Google keys in the public profile, browser storage, logs, or exported public JSON.

---

## 7. Implementation sequence

Work in this order. Do not start with CSS alone.

### Phase A — Audit and model
- Trace every current Settings route and component.
- Trace each field to its model, API endpoint, and backend persistence.
- Identify duplicate settings, dead controls, placeholder integrations, and permission mismatches.
- Produce the source-of-truth matrix.
- Confirm the actual backend repository and schema before proposing SQL changes.

### Phase B — Information architecture and shell
- Implement the Cloudflare-inspired vertical settings shell.
- Remove duplicate navigation destinations.
- Implement vertical setting rows and section hierarchy.
- Keep existing functionality working while components are moved.

### Phase C — Canonical clinic location and editable profile
- Consolidate location data into one canonical persisted record.
- Migrate existing values safely and deterministically.
- Build one clinic-profile view model joining canonical location data with public-only profile data.
- Replace raw form sections with the editable public-page preview.
- Verify that one location change updates every dependent display.

### Phase D — Google Maps
- Fix `share.google` and other supported Google Maps URL parsing.
- Implement a real map preview with a marker.
- Reuse the same canonical location fields for autocomplete and pasted links.
- Add automated parser, redirect, service, and UI tests.

### Phase E — WhatsApp Business
- Implement the actual Meta Embedded Signup flow and backend token exchange, subject to required Meta account/app eligibility.
- Add clear connection states and safe disconnect/reconnect handling.
- Preserve existing templates and consent behavior.
- Do not mark the work complete until a real Meta test business can connect and the linked phone/account details are verified.

### Phase F — Audit all Settings sections
- Apply the same design and ownership principles to every settings category.
- Remove remaining generic card/grid layouts from Settings.
- Verify all settings still save, load, and respect permissions.
- Test light/dark mode and supported languages.

---

## 8. Acceptance criteria

The redesign is not complete until all of the following are true:

### Navigation and presentation
- [ ] Settings has a coherent vertical navigation hierarchy.
- [ ] Settings pages use vertical sections/rows, not generic card grids.
- [ ] Every page explains what its settings affect.
- [ ] Desktop and mobile layouts are usable and consistent.
- [ ] No duplicate settings destinations remain.

### Clinic profile and location
- [ ] There is exactly one location settings destination.
- [ ] Country, city, address, postal code, coordinates, and Place ID have one canonical persisted source.
- [ ] Public clinic profile displays the canonical location without saving a duplicate.
- [ ] Editing the profile feels like editing the actual public clinic page.
- [ ] Preview updates from the same data that the public page uses.
- [ ] Images/media are uploaded once and referenced, not duplicated.
- [ ] Existing clinic data survives migration.

### Google Maps
- [ ] The supplied `https://share.google/k1WrMipGL1SyqbLt9` URL resolves successfully when valid.
- [ ] Standard Google Maps links and supported short links work.
- [ ] Non-Google URLs are rejected safely.
- [ ] A real map preview and marker appear for a saved location.
- [ ] Selecting a place or importing a link updates the same canonical record.
- [ ] Missing keys and API failures show useful states rather than a blank map.

### WhatsApp
- [ ] There is a visible Connect WhatsApp Business button.
- [ ] It launches the real Meta authorization/onboarding flow.
- [ ] The backend securely stores and manages the resulting connection.
- [ ] Connected/disconnected/error states are accurate.
- [ ] No secrets are exposed in browser code.
- [ ] Existing patient consent and message-template behavior remains intact.
- [ ] If Meta prerequisites are not provisioned, the UI explains exactly what is missing and does not pretend to be connected.

### Quality
- [ ] All existing settings save and reload correctly.
- [ ] Permission restrictions remain enforced in both UI and API.
- [ ] No silent data loss or duplicate source of truth.
- [ ] Unit and integration tests cover the changed behavior.
- [ ] Build, lint, and relevant test suites pass.
- [ ] Final report lists changed files, migrations, tests run, unresolved external prerequisites, and any work that could not be verified.

---

## 9. Non-goals and guardrails

- Do not redesign the entire Dontalist application.
- Do not change the odontogram, patient record, appointment, billing, or clinical workflows as part of this task.
- Do not add new modules or competitor-inspired features.
- Do not replace working product behavior with static mockups.
- Do not use generic SaaS copy such as "manage everything in one place".
- Do not claim an integration works unless it has been tested against the real provider.
- Do not change database structure without a migration and a verified rollback/backup plan.
- Do not remove legacy fields until data has been migrated and old records have been checked.
- Do not treat this document as permission to rewrite unrelated application architecture.

**Definition of done:** Settings should feel like a deliberate control surface for a real dental clinic. The clinic owner edits one coherent clinic profile, configures one canonical location, sees the actual map and public-page preview, and can genuinely connect external services. The interface must make the underlying product relationships clear instead of hiding them inside generic forms.


---

## 10. Explicit design correction — no grid layouts in Settings

This section is a direct clarification from the product owner and takes precedence over any earlier interpretation that Settings should use grids.

The product owner originally requested grids, but after using the implementation found that they make Settings confusing: too many unrelated controls appear simultaneously, the relationship between settings becomes unclear, and it is difficult to tell which control belongs to which setting.

**The decision is now explicit: do not use grid layouts as the organizing pattern anywhere in Settings.**

Use the supplied Cloudflare Dashboard screenshot as the visual reference for the overall Settings experience. The desired quality is its coherent, vertical, section-by-section presentation.

### Required visual structure

- A vertical Settings navigation, with a clear active state.
- A main content column that reads naturally from top to bottom.
- A page title and short description.
- Each setting group appears as a distinct vertical section.
- Each individual setting appears as a horizontal row where appropriate: setting name and explanation on the left, control or action on the right.
- Use thin dividers between setting rows and larger spacing between sections.
- Keep related controls together in the same section, in a deliberate order.
- Use tables only when the data is genuinely tabular (for example, a list of team members, connected accounts, or environment-like key/value records). Do not turn settings into a grid of tiles.
- At supported desktop/tablet widths, keep the row label, explanation and control aligned consistently; do not introduce phone-specific layouts in this task.

### Do not do this

- No card grids for settings categories.
- No multi-column tile layouts for individual settings.
- No dashboard-style collection of cards.
- No arbitrary boxes around every setting.
- No layout where every setting competes for attention at once.
- No nested card inside card patterns.
- No forced equal-height panels or decorative feature tiles.

### Do this instead

Think of the Cloudflare screenshot: a settings page is a long, readable, structured control surface. The user scrolls through related settings in a predictable order. The hierarchy comes from typography, spacing, alignment, section headings and dividers—not from a grid of containers.

The screenshot is a layout and information-hierarchy reference only. Keep Dontalist's own brand, typography, colors, controls and interaction conventions.

**This correction applies to every Settings section**, including Clinic Profile, Location & Regional, Practice, People & Access, Clinical Configuration, Messaging & Integrations, and Workspace Preferences. It does not prohibit grids in unrelated parts of the application where grids are appropriate.

### Acceptance criteria addendum

- [ ] No settings page uses a grid of cards or tiles as its primary layout.
- [ ] Settings can be understood by reading vertically from top to bottom.
- [ ] Individual setting rows have consistent label, description and control alignment.
- [ ] Related settings are grouped by clear section headings and dividers.
- [ ] The interface does not display every unrelated setting at once.
- [ ] The supplied Cloudflare screenshot has been used as the reference for hierarchy and flow, not merely as loose inspiration.
