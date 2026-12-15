import { ClinicLocation } from '../models/dental.models';
import { clinicPath, displayName, safeUrl } from './clinic-profile-rules';

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Day = (typeof DAYS)[number];
export interface Interval { open: string; close: string }
/** A day that is missing or empty is a closed day. At most two intervals a day (a lunch break splits it). */
export type WeekHours = Partial<Record<Day, Interval[]>>;
export interface Choice { id: string; label: string }
export interface PublicService extends Choice { description?: string; priceFrom?: number; priceTo?: number }

/**
 * What a public page may show: exactly what GET /v1/public/clinics/:country/:city/:slug returns (labels already in the page language).
 * Subscription, owner and every other private field never enter this record.
 */
export interface PublicClinic {
  path: string;
  lang: 'en' | 'fr' | 'ar';
  name: string;
  intro?: string;
  description?: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  website?: string;
  instagram?: string;
  facebook?: string;
  otherLinks: { label: string; url: string }[];
  country?: string;
  countryCode?: string;
  region?: string;
  city?: string;
  lat?: number;
  lng?: number;
  dentist?: { name?: string; title?: string; bio?: string; qualifications?: string[] };
  specialties: Choice[];
  languages: Choice[];
  services: PublicService[];
  hours?: WeekHours;
  cover?: string;
  gallery: string[];
  updatedAt?: string;
}

export type PublicLookup = { kind: 'found'; clinic: PublicClinic } | { kind: 'redirect'; to: string } | { kind: 'none' };

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const choices = (v: unknown): Choice[] => (Array.isArray(v) ? v.filter((x): x is Choice => !!x && typeof x.id === 'string' && typeof x.label === 'string') : []);
const hhmm = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** Checks an API answer before it is rendered; anything malformed is dropped rather than shown. */
export function parseClinic(raw: unknown, lang: PublicClinic['lang']): PublicClinic | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || typeof r['name'] !== 'string' || typeof r['path'] !== 'string' || !/^\/clinics\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/.test(r['path'])) return null;
  const hours: WeekHours = {};
  const oh = r['openingHours'] as Record<string, unknown> | undefined;
  for (const d of DAYS) { const iv = oh?.[d]; if (Array.isArray(iv)) { const ok = iv.filter((i): i is Interval => !!i && hhmm(i.open) && hhmm(i.close)).slice(0, 2); if (ok.length) hours[d] = ok; } }
  const dentist = r['dentist'] as Record<string, unknown> | undefined;
  return {
    path: r['path'], lang, name: r['name'], intro: str(r['intro']), description: str(r['description']), address: str(r['address']), phone: str(r['phone']), whatsapp: str(r['whatsapp']),
    website: safeUrl(str(r['website'])), instagram: safeUrl(str(r['instagram'])), facebook: safeUrl(str(r['facebook'])),
    otherLinks: (Array.isArray(r['otherLinks']) ? r['otherLinks'] : []).flatMap((x: { label?: unknown; url?: unknown }) => (typeof x?.label === 'string' && safeUrl(str(x.url)) ? [{ label: x.label, url: safeUrl(str(x.url))! }] : [])),
    country: str(r['country']), countryCode: str(r['countryCode']), region: str(r['region']), city: str(r['city']), lat: num(r['lat']), lng: num(r['lng']),
    dentist: dentist && typeof dentist === 'object' ? { name: str(dentist['name']), title: str(dentist['title']), bio: str(dentist['bio']), qualifications: Array.isArray(dentist['qualifications']) ? (dentist['qualifications'] as unknown[]).filter((x): x is string => typeof x === 'string') : undefined } : undefined,
    specialties: choices(r['specialties']), languages: choices(r['languages']),
    services: (Array.isArray(r['services']) ? r['services'] : []).flatMap((s: Record<string, unknown>) => (typeof s?.['id'] === 'string' && typeof s['label'] === 'string' ? [{ id: s['id'], label: s['label'], description: str(s['description']), priceFrom: num(s['priceFrom']), priceTo: num(s['priceTo']) }] : [])),
    hours: Object.keys(hours).length ? hours : undefined,
    cover: safeUrl(str(r['cover'])), gallery: (Array.isArray(r['gallery']) ? r['gallery'] : []).map((g: unknown) => safeUrl(str(g))).filter((g): g is string => !!g), updatedAt: str(r['updatedAt']),
  };
}

/** The single-owner local mode keeps hours as one interval on some weekdays; the public page shows them the same way. */
function weekFrom(h: ClinicLocation['hours']): WeekHours | undefined {
  if (!h?.days?.length) return undefined;
  const out: WeekHours = {}; for (const d of h.days) out[DAYS[(d + 6) % 7]] = [{ open: h.open, close: h.close }];
  return out;
}

/** Preview in local mode (no backend): free-text lists become choices labelled by their own text. */
export function publicRecord(c: ClinicLocation, lang: 'en' | 'fr', labels: Readonly<Record<string, string>> = {}): PublicClinic | null {
  const p = c.profile;
  if (!p?.slug || !p.country || !p.city) return null;
  const own = (xs: string[] | undefined): Choice[] => (xs ?? []).map((x) => ({ id: x, label: labels[x] ?? x }));
  return {
    path: clinicPath(p.country, p.city, p.slug), lang, name: displayName(c), intro: p.intro, description: p.description, address: c.address, phone: c.phone, whatsapp: p.whatsapp,
    website: safeUrl(p.website), instagram: safeUrl(p.instagram), facebook: safeUrl(p.facebook), otherLinks: [],
    country: p.country, countryCode: p.countryCode, region: p.region, city: p.city, lat: p.lat, lng: p.lng,
    specialties: own(p.specialties), languages: own(p.languages), services: own(p.services), hours: weekFrom(c.hours), cover: p.cover, gallery: p.gallery ?? [],
  };
}
