// One renderer for every printed document. A document says WHAT it contains (DocContent); a template says HOW it looks
// and which sections appear in which order (DocTemplate). Nothing here knows about invoices or patients.

export type DocKind = 'invoice' | 'quote' | 'receipt' | 'prescription' | 'report' | 'letter';
export const DOC_KINDS: readonly DocKind[] = ['invoice', 'quote', 'receipt', 'prescription', 'report', 'letter'];

export type SectionId = 'sender' | 'title' | 'facts' | 'body' | 'chart' | 'notes' | 'signature';
/** The only documents that may carry the tooth chart: a clinical report, a referral letter and a treatment plan. Invoices, receipts and prescriptions never do. */
export const CHART_KINDS: readonly DocKind[] = ['report', 'letter', 'quote'];
export const SECTIONS: readonly SectionId[] = ['sender', 'title', 'facts', 'body', 'chart', 'notes', 'signature'];

export type DocStyle = 'modern' | 'minimal' | 'bold';
export const DOC_STYLES: readonly DocStyle[] = ['modern', 'minimal', 'bold'];
export type DocFont = 'sans' | 'serif';
export type DocPaper = 'a4' | 'a5' | 'letter';

export interface DocTemplate {
  id: string;
  name: string;
  style: DocStyle;
  /** Hex colour of the title rule, the Bold band and the totals. Black by default. */
  accent: string;
  font: DocFont;
  paper: DocPaper;
  /** The clinic's own logo as a data URL; none means the document carries no logo. */
  logo?: string;
  showLogo: boolean;
  headerNote: string;
  footerNote: string;
  /** Every section exactly once; `hidden` switches some off without losing their place. */
  order: SectionId[];
  hidden: SectionId[];
  /** Kinds of document that carry the tooth chart in their `chart` section. */
  chartKinds: DocKind[];
  builtin?: boolean;
}

export type DocBlock =
  | { type: 'table'; head: string[]; rows: string[][]; right?: number[]; foot?: string[][] }
  | { type: 'rows'; rows: { label: string; value: string; strong?: boolean }[] }
  | { type: 'list'; items: string[] }
  | { type: 'text'; text: string }
  | { type: 'heading'; text: string; note?: string };

export interface DocContent {
  kind: DocKind;
  lang: string;
  dir: 'ltr' | 'rtl';
  clinic: string;
  /** Lines under the clinic name: the dentist, address, phone. */
  sender: string[];
  title: string;
  number?: string;
  /** Lines under the title (what a credit note cancels, who a letter goes to). */
  subtitle: string[];
  /** Patient, dates and other label/value facts shown together. */
  facts: { label: string; value: string }[];
  blocks: DocBlock[];
  notes: string[];
  /** Label of the signature line; none means no signature section. */
  signature?: string;
  chartTitle?: string;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Staff-typed text ends up inside HTML, so it is always escaped. */
export const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]);

const BASE_ORDER: SectionId[] = ['sender', 'title', 'facts', 'body', 'chart', 'notes', 'signature'];
const preset = (id: DocStyle, name: string, font: DocFont): DocTemplate => ({
  id, name, style: id, accent: '#0f172a', font, paper: 'a4', showLogo: true, headerNote: '', footerNote: '',
  order: [...BASE_ORDER], hidden: [], chartKinds: ['report'], builtin: true,
});
export const PRESETS: readonly DocTemplate[] = [preset('modern', 'Modern', 'sans'), preset('minimal', 'Minimal', 'sans'), preset('bold', 'Bold', 'sans')];
export const DEFAULT_TEMPLATE: DocTemplate = PRESETS[0];

const HEX = /^#[0-9a-f]{6}$/i;
const LOGO = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i;
const MAX_LOGO = 400_000;

/** Reads a stored template and repairs anything odd, so a damaged row never breaks printing. */
export function normalizeTemplate(raw: unknown): DocTemplate | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<DocTemplate>;
  if (typeof r.id !== 'string' || !r.id || typeof r.name !== 'string') return null;
  const seen = new Set<SectionId>();
  const order = [...(Array.isArray(r.order) ? r.order : []), ...SECTIONS].filter((s): s is SectionId => (SECTIONS as readonly string[]).includes(s) && !seen.has(s) && !!seen.add(s));
  return {
    id: r.id, name: r.name.slice(0, 40) || 'Template',
    style: DOC_STYLES.includes(r.style as DocStyle) ? (r.style as DocStyle) : 'modern',
    accent: HEX.test(r.accent ?? '') ? r.accent! : '#0f172a',
    font: r.font === 'serif' ? 'serif' : 'sans',
    paper: r.paper === 'a5' || r.paper === 'letter' ? r.paper : 'a4',
    logo: typeof r.logo === 'string' && r.logo.length <= MAX_LOGO && LOGO.test(r.logo) ? r.logo : undefined,
    showLogo: r.showLogo !== false,
    headerNote: String(r.headerNote ?? '').slice(0, 300), footerNote: String(r.footerNote ?? '').slice(0, 300),
    order,
    hidden: (Array.isArray(r.hidden) ? r.hidden : []).filter((s): s is SectionId => (SECTIONS as readonly string[]).includes(s)),
    chartKinds: (Array.isArray(r.chartKinds) ? r.chartKinds : []).filter((k): k is DocKind => CHART_KINDS.includes(k as DocKind)),
  };
}

/** Black or white, whichever reads better on the accent (the Bold band and totals use it for text). */
export function onAccent(hex: string): '#0a0a0a' | '#ffffff' {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return lum > 0.6 ? '#0a0a0a' : '#ffffff';
}

const PAGE = { a4: 'A4', a5: 'A5', letter: 'Letter' } as const;
const WIDTH = { a4: 794, a5: 560, letter: 816 } as const;
const FONT = { sans: '"Inter", "Segoe UI", Arial, sans-serif', serif: 'Georgia, "Times New Roman", serif' } as const;

/** X-Facture-inspired print system: precise hierarchy, restrained colour, disciplined tables and clinical layouts. */
function css(t: DocTemplate): string {
  const on = onAccent(t.accent);
  const common = `
  :root { --a: ${t.accent}; --on: ${on}; --ink: #111827; --mut: #64748b; --line: #e2e8f0; --soft: #f8fafc; }
  @page { size: ${PAGE[t.paper]}; margin: 15mm 16mm 17mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html { background: #f1f5f9; }
  body { font: 12px/1.55 ${FONT[t.font]}; color: var(--ink); margin: 0 auto; padding: 34px; max-width: ${WIDTH[t.paper]}px; background: #fff; }
  section, .top { margin: 0 0 22px; }
  .muted { color: var(--mut); }
  .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 28px; padding: 0 0 18px; border-bottom: 2px solid #0f172a; }
  .top > * { margin: 0; min-width: 0; }
  .sender { flex: 1 1 55%; min-width: 0; }
  .brand { display: flex; align-items: flex-start; gap: 12px; }
  .brand img { max-height: 54px; max-width: 150px; object-fit: contain; }
  .clinic { font-size: 17px; line-height: 1.25; font-weight: 750; letter-spacing: -.025em; margin: 0 0 5px; color: #0f172a; }
  .sender p { margin: 1px 0; color: #475569; font-size: 10.5px; line-height: 1.45; }
  .header-note { margin-top: 7px !important; font-size: 10px !important; }
  .title { flex: 0 0 auto; min-width: 180px; text-align: end; }
  .title h1 { margin: 0; color: #0f172a; font-size: 25px; line-height: 1.15; font-weight: 800; letter-spacing: -.04em; }
  .title p { margin: 5px 0 0; color: var(--mut); font-size: 10.5px; }
  .facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 26px; padding: 13px 0 15px; border-bottom: 1px solid var(--line); }
  .facts div { display: flex; flex-direction: column; min-width: 0; padding: 4px 0; }
  .facts span { font-size: 9px; line-height: 1.3; font-weight: 750; color: #64748b; text-transform: uppercase; letter-spacing: .075em; }
  .facts strong { margin-top: 3px; font-size: 11.5px; font-weight: 650; color: #0f172a; overflow-wrap: anywhere; }
  table { width: 100%; border-collapse: collapse; margin: 0 0 12px; }
  th { text-align: start; font-size: 9px; line-height: 1.3; text-transform: uppercase; letter-spacing: .07em; font-weight: 750; padding: 10px 9px; background: #0f172a; color: #fff; }
  td { padding: 10px 9px; border-bottom: 1px solid var(--line); vertical-align: top; font-size: 11px; color: #1e293b; }
  tbody tr:nth-child(even) td { background: #fbfcfe; }
  .n { text-align: end; font-variant-numeric: tabular-nums; white-space: nowrap; }
  tfoot td { font-weight: 750; border-top: 1px solid #94a3b8; border-bottom: 0; background: #fff !important; }
  .rows { width: min(100%, 340px); margin: 16px 0 0 auto; border-collapse: collapse; }
  .rows td { padding: 6px 8px; border-bottom: 1px solid #eef2f7; background: #fff !important; font-size: 11px; }
  .rows td:first-child { color: #64748b; }
  .rows td:last-child { text-align: end; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .rows tr:last-child td { border-top: 1px solid #0f172a; border-bottom: 0; padding-top: 10px; }
  .rows tr:last-child td strong { font-size: 16px; color: #0f172a; letter-spacing: -.02em; }
  h2 { font-size: 10px; line-height: 1.4; text-transform: uppercase; letter-spacing: .08em; color: #475569; margin: 20px 0 8px; }
  ul.list { list-style: none; counter-reset: prescription; margin: 0; padding: 0; }
  ul.list li { counter-increment: prescription; position: relative; padding: 12px 12px 12px; padding-inline-start: 42px; border-bottom: 1px solid var(--line); min-height: 42px; font-size: 12px; }
  ul.list li::before { content: counter(prescription, decimal-leading-zero); position: absolute; inset-inline-start: 10px; top: 12px; color: #94a3b8; font-size: 9px; font-weight: 750; font-variant-numeric: tabular-nums; }
  .text { margin: 0 0 12px; line-height: 1.75; white-space: normal; }
  .chart { border-top: 1px solid var(--line); padding-top: 12px; break-inside: avoid; }
  .chart svg { display: block; width: 100%; max-width: 520px; margin: 10px auto 0; height: auto; }
  .notes { margin-top: 26px; padding-top: 12px; border-top: 1px solid var(--line); }
  .notes p { margin: 0 0 5px; font-size: 9.5px; line-height: 1.5; color: #64748b; }
  .footer { margin-top: 30px; padding-top: 10px; border-top: 1px solid var(--line); font-size: 9px; color: #94a3b8; text-align: center; }
  .sign { margin-top: 56px; text-align: end; color: #64748b; font-size: 10px; }
  .sign span { display: inline-block; min-width: 210px; border-top: 1px solid #64748b; padding-top: 7px; }
  .document--receipt .rows { width: min(100%, 390px); margin-top: 20px; }
  .document--receipt .rows tr:first-child td { padding-top: 12px; }
  .document--receipt .rows tr:first-child strong { font-size: 19px; }
  .document--receipt .notes p:first-child { color: #0f172a; font-size: 11px; font-weight: 650; }
  .document--prescription .facts { grid-template-columns: 1fr 1fr; }
  .document--prescription .list { margin-top: 18px; }
  .document--prescription .sign { margin-top: 82px; }
  .document--report .chart { margin-top: 10px; }
  .document--letter .text { max-width: 100%; }
  .document--quote .rows, .document--invoice .rows { margin-top: 18px; }
  .document--quote .notes, .document--invoice .notes { margin-top: 24px; }
  @media screen and (max-width: 700px) { body { padding: 20px; } .top { gap: 16px; } .title { min-width: 130px; } .title h1 { font-size: 20px; } }
  @media print {
    html { background: #fff; }
    body { padding: 0; margin: 0; max-width: none; }
    .top, .facts, .chart, .notes, .sign { break-inside: avoid; }
    thead { display: table-header-group; }
    tfoot { display: table-footer-group; }
    tr { break-inside: avoid; }
    a { color: inherit; text-decoration: none; }
  }`;
  if (t.style === 'bold') return common + `
  .top { background: var(--a); color: var(--on); padding: 20px 22px; border: 0; }
  .clinic, .title h1 { color: var(--on); }
  .sender p, .title p { color: var(--on); opacity: .82; }
  th { background: var(--a); }
  .rows tr:last-child td { border-top: 2px solid var(--a); }
  .rows tr:last-child td strong { color: var(--a); }`;
  if (t.style === 'minimal') return common + `
  .top { border-bottom: 1px solid #cbd5e1; }
  th { background: #f1f5f9; color: #334155; border-bottom: 1px solid #cbd5e1; }
  .rows tr:last-child td { border-top: 1px solid #64748b; }
  .rows tr:last-child td strong { color: #0f172a; }`;
  return common + `
  .title h1 { color: var(--a); }
  th { background: #0f172a; }
  .rows tr:last-child td { border-top: 2px solid var(--a); }
  .rows tr:last-child td strong { color: var(--a); }
  .chart h2 { color: var(--a); }`;
}

const cell = (v: string, i: number, right: number[], tag: 'td' | 'th') => `<${tag}${right.includes(i) ? ' class="n"' : ''}>${esc(v)}</${tag}>`;

function block(b: DocBlock): string {
  switch (b.type) {
    case 'table': {
      const right = b.right ?? [];
      return `<table><thead><tr>${b.head.map((h, i) => cell(h, i, right, 'th')).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((v, i) => cell(v, i, right, 'td')).join('')}</tr>`).join('')}</tbody>${b.foot?.length ? `<tfoot>${b.foot.map((r) => `<tr>${r.map((v, i) => cell(v, i, right, 'td')).join('')}</tr>`).join('')}</tfoot>` : ''}</table>`;
    }
    case 'rows': return `<table class="rows"><tbody>${b.rows.map((r) => `<tr><td>${esc(r.label)}</td><td class="n">${r.strong ? `<strong>${esc(r.value)}</strong>` : esc(r.value)}</td></tr>`).join('')}</tbody></table>`;
    case 'list': return `<ul class="list">${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
    case 'text': return `<p class="text">${esc(b.text).replace(/\r?\n/g, '<br>')}</p>`;
    case 'heading': return `<h2>${esc(b.text)}</h2>${b.note ? `<p class="muted">${esc(b.note)}</p>` : ''}`;
  }
}

export interface RenderOptions {
  /** The tooth chart as an SVG string; the chart section is left out without it. */
  chart?: string;
  /** The preview shows the document without opening the print dialog. */
  preview?: boolean;
}

export function renderDocument(c: DocContent, t: DocTemplate = DEFAULT_TEMPLATE, o: RenderOptions = {}): string {
  const senderHtml = `<div class="sender"><div class="brand">${t.showLogo && t.logo ? `<img src="${esc(t.logo)}" alt="">` : ''}<p class="clinic">${esc(c.clinic)}</p></div>${c.sender.filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join('')}${t.headerNote ? `<p class="header-note">${esc(t.headerNote)}</p>` : ''}</div>`;
  const titleHtml = `<div class="title"><h1>${esc(c.title)}${c.number ? ` N° ${esc(c.number)}` : ''}</h1>${c.subtitle.filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
  const shown = (s: SectionId): boolean => !t.hidden.includes(s) && (s !== 'chart' || (!!o.chart && CHART_KINDS.includes(c.kind) && t.chartKinds.includes(c.kind)))
    && (s !== 'signature' || !!c.signature) && (s !== 'notes' || c.notes.some(Boolean)) && (s !== 'facts' || c.facts.some((f) => f.value));
  const order = t.order.filter(shown);
  const out: string[] = [];
  for (let i = 0; i < order.length; i++) {
    const s = order[i];
    const next = order[i + 1];
    if ((s === 'sender' && next === 'title') || (s === 'title' && next === 'sender')) { // the two sit opposite each other in one header row
      out.push(`<div class="top">${s === 'sender' ? senderHtml + titleHtml : titleHtml + senderHtml}</div>`); i++; continue;
    }
    if (s === 'sender') out.push(`<div class="top">${senderHtml}</div>`);
    else if (s === 'title') out.push(`<div class="top">${titleHtml}</div>`);
    else if (s === 'facts') out.push(`<section class="facts">${c.facts.filter((f) => f.value).map((f) => `<div><span>${esc(f.label)}</span><strong>${esc(f.value)}</strong></div>`).join('')}</section>`);
    else if (s === 'body') out.push(`<section>${c.blocks.map(block).join('')}</section>`);
    else if (s === 'chart') out.push(`<section class="chart">${c.chartTitle ? `<h2>${esc(c.chartTitle)}</h2>` : ''}${o.chart}</section>`);
    else if (s === 'notes') out.push(`<section class="notes">${c.notes.filter(Boolean).map((n) => `<p>${esc(n)}</p>`).join('')}</section>`);
    else out.push(`<p class="sign"><span>${esc(c.signature ?? '')}</span></p>`);
  }
  if (t.footerNote) out.push(`<p class="footer">${esc(t.footerNote)}</p>`);
  return `<!doctype html><html lang="${esc(c.lang)}" dir="${c.dir}"><head><meta charset="utf-8"><title>${esc(c.title)}${c.number ? ' ' + esc(c.number) : ''}</title><style>${css(t)}</style></head><body class="document document--${c.kind}">
${out.join('\n')}
${o.preview ? '' : `<script>window.addEventListener('load', function () { window.print(); });</script>`}
</body></html>`;
}
