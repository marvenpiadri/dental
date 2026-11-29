import { Day, DAYS, Interval } from '../denteus/rules/public-record';

export interface SelService { id: string; description?: string; priceFrom?: number; priceTo?: number; visible: boolean }
export interface Selections { specialties: string[]; languages: string[]; services: SelService[] }
export type Prof = Record<string, unknown>;
export type Hours = Partial<Record<Day, Interval[]>>;
export interface CatalogItem { id: string; kind: 'specialty' | 'service' | 'language'; parentId: string | null; labels: { en: string; fr: string; ar: string }; active: boolean; position: number; uses?: number }

const has = (v: unknown): boolean => (typeof v === 'string' ? v.trim().length > 0 : v !== undefined && v !== null);

/** [key, done, required to publish]. The server applies the same rules (src/profile/bundle.ts) and is the authority; this gives live feedback while typing. */
const CHECKS: [string, (p: Prof, s: Selections) => boolean, boolean][] = [
  ['description', (p) => has(p['description']) && String(p['description']).trim().length >= 40, true],
  ['dentist', (p) => has((p['dentist'] as Prof | undefined)?.['name']), false],
  ['city', (p) => has(p['countryCode']) && has(p['city']), true],
  ['address', (p) => has(p['address']), true],
  ['coordinates', (p) => typeof p['lat'] === 'number' && typeof p['lng'] === 'number', false],
  ['languages', (_, s) => s.languages.length > 0, false],
  ['specialties', (_, s) => s.specialties.length > 0, true],
  ['services', (_, s) => s.services.length > 0, false],
  ['contact', (p) => has(p['phone']) || has(p['whatsapp']), true],
  ['hours', (p) => Object.keys((p['openingHours'] as object | undefined) ?? {}).length > 0, false],
  ['slug', (p) => has(p['slug']), true],
];

export function completeness(p: Prof, s: Selections): { total: number; done: number; missing: string[]; blockers: string[] } {
  const missing = CHECKS.filter(([, ok]) => !ok(p, s)).map(([k]) => k);
  return { total: CHECKS.length, done: CHECKS.length - missing.length, missing, blockers: CHECKS.filter(([k, , req]) => req && missing.includes(k)).map(([k]) => k) };
}

/** The editor's sections and the checks that complete each one. */
export const SECTIONS = [
  { id: 'identity', checks: ['description', 'dentist'] },
  { id: 'location', checks: ['city', 'address', 'coordinates'] },
  { id: 'languages', checks: ['languages'] },
  { id: 'specialties', checks: ['specialties'] },
  { id: 'services', checks: ['services'] },
  { id: 'contact', checks: ['contact'] },
  { id: 'hours', checks: ['hours'] },
  { id: 'address', checks: ['slug'] },
  { id: 'publish', checks: [] },
] as const;
export type SectionId = (typeof SECTIONS)[number]['id'];

/** Coordinates from a pasted Google Maps address. Short links (maps.app.goo.gl) carry none and can't be opened from here. */
export function parseMapsLink(text: string): { lat: number; lng: number } | null {
  let s = text.trim(); try { s = decodeURIComponent(s); } catch { /* use as typed */ }
  const m = /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/.exec(s) ?? /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/.exec(s) ?? /[?&](?:q|query|ll|destination|center)=(-?\d{1,2}(?:\.\d+)?)[,\s+]+(-?\d{1,3}(?:\.\d+)?)/.exec(s) ?? /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(s);
  if (!m) return null;
  const lat = Number(m[1]), lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

/** What is wrong with one week of hours, if anything: a day's close not after its open, or overlapping intervals. */
export function hoursProblem(h: Hours): Day | null {
  for (const d of DAYS) {
    const iv = h[d] ?? [];
    if (iv.some((i) => !i.open || !i.close || i.close <= i.open)) return d;
    if (iv.length === 2 && iv[1].open < iv[0].close) return d;
  }
  return null;
}
