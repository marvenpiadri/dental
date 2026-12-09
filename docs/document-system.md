> **SPECIALIST REFERENCE — verify persistence details against current source.** This document includes IndexedDB-era template storage assumptions. The shared document model/renderer notes may remain useful, but do not assume its storage and backend statements describe the current deployed architecture. See [the documentation index](README.md).

# Document system

One content model (`DocContent`) and one renderer (`documents/doc-engine.ts`) serve every printed document: invoice, quote, receipt, care statement, prescription, tooth chart report, letters and referrals.
A clinic controls the look through templates (Settings > Documents): style (Modern, Minimal, Bold), accent, typeface, paper, logo, header and footer notes, section order and visibility, and which documents show the tooth chart.
Templates and per-kind defaults are stored with the clinic location settings (`docTemplates`, `docDefaults`) through the clinic API. The designer preview is the same HTML that prints.

- Tooth chart: `documents/chart-svg.ts` draws a vector SVG from the patient's recorded chart (FDI numbers, letter codes, hatching, legend; black and white only, readable in grayscale).
- PDF: browser print-to-PDF (no server, no new dependency). A server renderer would be a backend task.
- Print visual direction: follow the X-Facture document system's editorial hierarchy—clinic identity and document number in a clear masthead, compact metadata, precise line-item tables, restrained accent colour and a strong total. Dontalist adapts this structure to dental documents rather than reusing a generic commercial invoice layout.
- Modern is the default template. Minimal remains monochrome; Bold remains available for clinics that deliberately choose an accent header. The same renderer applies document-kind-specific treatment to invoices, quotes, receipts, prescriptions, reports and letters.
- Print CSS is independent of the application theme and always renders on white paper with print-safe contrast. RTL documents use logical alignment and spacing.
- Data model: records are never changed by templates; only presentation is stored.

## Tooth chart artwork
The printed chart uses the tooth shapes and the oval two-arch layout of react-odontogram (MIT, by biomathcode, the library behind dental.coolhead.in), kept in `documents/tooth-paths.ts` with its licence in `tooth-paths.LICENSE.txt`. Keep that notice if the file is copied or changed.
Teeth are empty by default, with a striped band around each silhouette. Only recorded findings are drawn on top (hatching for caries, solid for fillings by surface, letter codes, a thick outline for crowns, an X for missing teeth), in black and white.
It reads the same chart data as the interactive chart and adds no dependency (the shapes are copied as data, not the React package).
