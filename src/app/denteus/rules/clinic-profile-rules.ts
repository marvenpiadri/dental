import { ClinicLocation, ClinicProfile } from '../models/dental.models';
import type { PublicClinic } from './public-record';

/** Segments that would collide with routes or look official. Checked for the clinic segment only. */
export const RESERVED_SLUGS: readonly string[] = ['admin', 'api', 'app', 'new', 'edit', 'search', 'sitemap', 'robots', 'login', 'sign-in', 'settings', 'setup', 'today', 'calendar', 'patients', 'dontalist', 'null', 'undefined'];

const SPECIAL: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ł: 'l', ı: 'i', þ: 'th', ð: 'd' };

/** URL-safe lowercase text: accents and special letters become plain letters. Scripts without a Latin form (Arabic, Chinese) give '' and the caller falls back. */
export function slugify(text: string, max = 60): string {
  const plain = text.toLowerCase().replace(/[ßæœøđłıþð]/g, (c) => SPECIAL[c] ?? c).normalize('NFKD').replace(/\p{M}/gu, '');
  return plain.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/g, '');
}

export type SlugProblem = 'empty' | 'format' | 'reserved' | 'short';
export function slugProblem(slug: string | undefined): SlugProblem | null {
  if (!slug) return 'empty';
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 60) return 'format';
  if (slug.length < 3) return 'short';
  if (RESERVED_SLUGS.includes(slug)) return 'reserved';
  return null;
}

export const clinicPath = (country: string, city: string, slug: string): string => `/clinics/${slugify(country)}/${slugify(city)}/${slug}`;

/** A clinic as the shared registry knows it. The registry is the backend's job; the frontend can only see what it is given. */
export interface RegistryEntry { id: string; path: string; previousPaths: string[] }

export type PathCheck = 'ok' | 'taken' | 'redirects';
/** `taken`: another clinic publishes there now. `redirects`: another clinic used to, and its old URL redirects here. */
export function checkPath(path: string, ownerId: string, registry: readonly RegistryEntry[]): PathCheck {
  const others = registry.filter((r) => r.id !== ownerId);
  if (others.some((r) => r.path === path)) return 'taken';
  return others.some((r) => r.previousPaths.includes(path)) ? 'redirects' : 'ok';
}

/** First free path for a base slug: `name`, `name-2`, `name-3`. Same input and registry always give the same answer. */
export function freeSlug(base: string, country: string, city: string, ownerId: string, registry: readonly RegistryEntry[]): string {
  const root = slugify(base) || 'clinic';
  const start = slugProblem(root) ? `${root}-clinic` : root;
  for (let n = 1; n < 1000; n++) {
    const candidate = n === 1 ? start : `${start}-${n}`;
    if (!slugProblem(candidate) && checkPath(clinicPath(country, city, candidate), ownerId, registry) === 'ok') return candidate;
  }
  return `${start}-${ownerId.slice(0, 6)}`;
}

/** Changing a published slug keeps the old one as a redirect. Going back to an old slug drops it from the list, so redirects can never loop. */
export function changeSlug(profile: ClinicProfile, next: string): ClinicProfile {
  if (next === profile.slug) return profile;
  const previous = new Set(profile.previousSlugs ?? []);
  if (profile.slug && profile.state !== 'draft') previous.add(profile.slug);
  previous.delete(next);
  return { ...profile, slug: next, previousSlugs: [...previous] };
}

export type PublishProblem = 'name' | 'country' | 'city' | 'slug' | 'contact' | 'location' | 'description' | 'specialties' | 'address';
/** Mirrors what the server requires before a page can go live; `extra` carries the clinic's own address and phone. */
export function publishProblems(name: string | undefined, p: ClinicProfile, extra: { address?: string; phone?: string } = {}): PublishProblem[] {
  const out: PublishProblem[] = [];
  if (!(p.displayName?.trim() || name?.trim())) out.push('name');
  if (!p.country?.trim() || !p.countryCode?.trim()) out.push('country');
  if (!p.city?.trim()) out.push('city');
  if (slugProblem(p.slug)) out.push('slug');
  if (!(p.lat !== undefined && p.lng !== undefined) && !p.placeId) out.push('location');
  if (!(p.whatsapp?.trim() || extra.phone?.trim())) out.push('contact');
  if ((p.description?.trim().length ?? 0) < 40) out.push('description');
  if (!p.specialties?.length) out.push('specialties');
  if (!extra.address?.trim()) out.push('address');
  return out;
}

export const displayName = (c: ClinicLocation): string => c.profile?.displayName?.trim() || c.name;

const cut = (t: string, n: number): string => { const s = t.replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const k = s.lastIndexOf(' ', n - 1); return s.slice(0, k > n * 0.6 ? k : n - 1).replace(/[\s,;:.-]+$/, '') + '…'; };

/** Only what the clinic actually entered goes into the description; nothing is invented. */
export function seoDescription(c: PublicClinic): string {
  if (c.intro?.trim()) return cut(c.intro, 155);
  if (c.description?.trim()) return cut(c.description, 155);
  const where = [c.city, c.country].filter(Boolean).join(', '), what = c.specialties.slice(0, 3).map((s) => s.label).join(', ');
  const head = c.lang === 'fr' ? `${c.name}, cabinet dentaire à ${where}.` : `${c.name}, dental clinic in ${where}.`;
  return cut(what ? `${head} ${c.lang === 'fr' ? 'Spécialités' : 'Specialties'} : ${what}.` : head, 155);
}

export const seoTitle = (c: PublicClinic): string => `${c.name} · ${c.lang === 'fr' ? 'Cabinet dentaire' : 'Dental clinic'}${c.city ? (c.lang === 'fr' ? ` à ${c.city}` : ` in ${c.city}`) : ''}`;

const DAY_NAMES: Record<string, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

/** schema.org Dentist. Fields the clinic did not fill in are left out rather than guessed. */
export function jsonLd(c: PublicClinic, url: string, currency?: string): Record<string, unknown> {
  const data: Record<string, unknown> = { '@context': 'https://schema.org', '@type': 'Dentist', name: c.name, url };
  const desc = c.intro || c.description; if (desc) data['description'] = cut(desc, 300);
  if (c.phone) data['telephone'] = c.phone;
  if (c.address || c.city || c.countryCode) data['address'] = Object.fromEntries(Object.entries({ '@type': 'PostalAddress', streetAddress: c.address, addressLocality: c.city, addressRegion: c.region, addressCountry: c.countryCode }).filter(([, v]) => v));
  if (c.lat !== undefined && c.lng !== undefined) data['geo'] = { '@type': 'GeoCoordinates', latitude: c.lat, longitude: c.lng };
  const spec = Object.entries(c.hours ?? {}).flatMap(([d, iv]) => (iv ?? []).map((i) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: DAY_NAMES[d], opens: i.open, closes: i.close })));
  if (spec.length) data['openingHoursSpecification'] = spec;
  const same = [c.website, c.instagram, c.facebook, ...c.otherLinks.map((l) => l.url)].filter((x): x is string => !!x);
  if (same.length) data['sameAs'] = same;
  if (c.cover) data['image'] = c.cover;
  if (c.languages.length) data['knowsLanguage'] = c.languages.map((l) => l.id);
  if (c.dentist?.name) data['employee'] = Object.fromEntries(Object.entries({ '@type': 'Person', name: c.dentist.name, jobTitle: c.dentist.title }).filter(([, v]) => v));
  if (c.services.length) data['makesOffer'] = c.services.map((s) => ({ '@type': 'Offer', itemOffered: Object.fromEntries(Object.entries({ '@type': 'Service', name: s.label, description: s.description }).filter(([, v]) => v)),
    ...(s.priceFrom !== undefined && currency ? { priceSpecification: Object.fromEntries(Object.entries({ '@type': 'PriceSpecification', minPrice: s.priceFrom, maxPrice: s.priceTo, priceCurrency: currency }).filter(([, v]) => v !== undefined)) } : {}) }));
  return data;
}

/** Only absolute http(s) links are published; anything else (javascript:, data:) is dropped. */
export const safeUrl = (raw: string | undefined): string | undefined => {
  try { const u = new URL(raw ?? ''); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined; } catch { return undefined; }
};
