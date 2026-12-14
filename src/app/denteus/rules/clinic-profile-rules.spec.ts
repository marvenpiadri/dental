import { describe, expect, it } from 'vitest';
import { changeSlug, checkPath, clinicPath, freeSlug, jsonLd, publishProblems, safeUrl, seoDescription, seoTitle, slugProblem, slugify } from './clinic-profile-rules';
import type { PublicClinic } from './public-record';


describe('slugify', () => {
  it('removes accents and special letters', () => {
    expect(slugify('Centre Dentaire Dalí – Salé')).toBe('centre-dentaire-dali-sale');
    expect(slugify('Straße Œuvre Ørsted')).toBe('strasse-oeuvre-orsted');
  });
  it('gives an empty slug for scripts with no Latin form', () => expect(slugify('عيادة')).toBe(''));
});

describe('slugProblem', () => {
  it('rejects empty, malformed, reserved and short slugs', () => {
    expect(slugProblem('')).toBe('empty');
    expect(slugProblem('Bad Slug')).toBe('format');
    expect(slugProblem('-x-')).toBe('format');
    expect(slugProblem('admin')).toBe('reserved');
    expect(slugProblem('ab')).toBe('short');
    expect(slugProblem('dali-2')).toBeNull();
  });
});

describe('collisions', () => {
  const taken = [{ id: 'b', path: '/clinics/morocco/sale/dali', previousPaths: ['/clinics/morocco/sale/old-dali'] }];
  it('validates the whole path, not the name', () => {
    expect(checkPath('/clinics/morocco/sale/dali', 'a', taken)).toBe('taken');
    expect(checkPath('/clinics/morocco/rabat/dali', 'a', taken)).toBe('ok');
    expect(checkPath('/clinics/morocco/sale/old-dali', 'a', taken)).toBe('redirects');
    expect(checkPath('/clinics/morocco/sale/dali', 'b', taken)).toBe('ok');
  });
  it('gives the same suffix every time and never an existing path', () => {
    expect(freeSlug('Dali', 'Morocco', 'Salé', 'a', taken)).toBe('dali-2');
    expect(freeSlug('Dali', 'Morocco', 'Salé', 'a', taken)).toBe('dali-2');
    expect(freeSlug('Dali', 'Morocco', 'Rabat', 'a', taken)).toBe('dali');
    expect(freeSlug('Admin', 'Morocco', 'Rabat', 'a', [])).toBe('admin-clinic');
    expect(freeSlug('عيادة', 'Morocco', 'Rabat', 'a', [])).toBe('clinic');
  });
  it('builds the path from the geographic segments', () => expect(clinicPath('Maroc', 'Salé', 'dali')).toBe('/clinics/maroc/sale/dali'));
});

describe('changeSlug', () => {
  it('keeps a published slug as a redirect and never lets it loop', () => {
    const live = { state: 'published' as const, slug: 'dali' };
    const moved = changeSlug(live, 'dali-centre');
    expect(moved.previousSlugs).toEqual(['dali']);
    const back = changeSlug(moved, 'dali');
    expect(back.slug).toBe('dali');
    expect(back.previousSlugs).toEqual(['dali-centre']);
  });
  it('does not keep drafts as redirects', () => expect(changeSlug({ state: 'draft', slug: 'x1x' }, 'y2y').previousSlugs).toEqual([]));
});

describe('publishing', () => {
  it('lists what is missing', () => {
    expect(publishProblems('Dali', { state: 'draft' })).toEqual(['country', 'city', 'slug', 'location', 'contact', 'description', 'specialties', 'address']);
    expect(publishProblems('Dali', { state: 'draft', country: 'Morocco', countryCode: 'MA', city: 'Salé', slug: 'dali', lat: 1, lng: 2, whatsapp: '+212', description: 'x'.repeat(40), specialties: ['general'] }, { address: '1 Rue X' })).toEqual([]);
    expect(publishProblems('Dali', { state: 'draft', country: 'Morocco', countryCode: 'MA', city: 'Salé', slug: 'dali', lat: 1, lng: 2, description: 'short', specialties: ['general'] }, { address: '1 Rue X', phone: '+212' })).toEqual(['description']);
  });
});

const page = (o: Partial<PublicClinic> = {}): PublicClinic => ({ path: '/clinics/morocco/sale/dali', lang: 'en', name: 'Centre Dentaire Dali', otherLinks: [], specialties: [], languages: [], services: [], gallery: [], ...o });

describe('seo', () => {
  it('uses only what the clinic entered', () => {
    expect(seoDescription(page({ city: 'Salé', country: 'Morocco' }))).toBe('Centre Dentaire Dali, dental clinic in Salé, Morocco.');
    expect(seoDescription(page({ lang: 'fr', city: 'Salé', country: 'Morocco', specialties: [{ id: 'orthodontics', label: 'Orthodontie' }] }))).toContain('Spécialités : Orthodontie.');
    expect(seoDescription(page({ intro: 'Hello' }))).toBe('Hello');
  });
  it('falls back to the description and cuts it at a word', () => {
    const d = seoDescription(page({ description: 'Un cabinet dentaire moderne. '.repeat(20) }));
    expect(d.length).toBeLessThanOrEqual(156); expect(d.endsWith('…')).toBe(true);
  });
  it('titles the page with the clinic and city', () => expect(seoTitle(page({ city: 'Salé' }))).toBe('Centre Dentaire Dali · Dental clinic in Salé'));
  it('leaves unknown fields out of the structured data', () => {
    const ld = jsonLd(page({ city: 'Salé', countryCode: 'MA' }), 'https://x.test/clinics/morocco/sale/dali');
    expect(ld['@type']).toBe('Dentist');
    for (const k of ['geo', 'telephone', 'openingHoursSpecification', 'makesOffer', 'employee', 'sameAs']) expect(ld).not.toHaveProperty(k);
    expect(ld['address']).toEqual({ '@type': 'PostalAddress', addressLocality: 'Salé', addressCountry: 'MA' });
  });
  it('describes hours, services, languages, the dentist and coordinates', () => {
    const ld = jsonLd(page({ lat: 34, lng: -5, hours: { mon: [{ open: '09:00', close: '12:00' }, { open: '14:00', close: '18:00' }] }, languages: [{ id: 'fr', label: 'Français' }], dentist: { name: 'Dr X', title: 'Orthodontist' },
      services: [{ id: 'braces', label: 'Braces', priceFrom: 3000, priceTo: 8000 }, { id: 'dental_cleaning', label: 'Cleaning' }] }), 'https://x.test/p', 'MAD');
    expect(ld['openingHoursSpecification']).toEqual([{ '@type': 'OpeningHoursSpecification', dayOfWeek: 'Monday', opens: '09:00', closes: '12:00' }, { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Monday', opens: '14:00', closes: '18:00' }]);
    expect(ld['knowsLanguage']).toEqual(['fr']); expect(ld['employee']).toEqual({ '@type': 'Person', name: 'Dr X', jobTitle: 'Orthodontist' }); expect(ld['geo']).toEqual({ '@type': 'GeoCoordinates', latitude: 34, longitude: -5 });
    const offers = ld['makesOffer'] as { priceSpecification?: unknown }[]; expect(offers[0].priceSpecification).toEqual({ '@type': 'PriceSpecification', minPrice: 3000, maxPrice: 8000, priceCurrency: 'MAD' }); expect(offers[1].priceSpecification).toBeUndefined(); // no price is invented
  });
  it('drops links that are not http(s)', () => {
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl('https://x.com/a')).toBe('https://x.com/a');
  });
});
