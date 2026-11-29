import { describe, expect, it } from 'vitest';
import { ClinicLocation } from '../models/dental.models';
import { parseClinic, publicRecord } from './public-record';

const clinic = (over: Partial<NonNullable<ClinicLocation['profile']>> = {}): ClinicLocation => ({
  id: 'a', name: 'Dali SARL', legalName: 'Dali SARL', taxId: 'ICE123', bank: 'RIB 999', invoiceNote: 'secret', code: 'M', timezone: 'UTC', active: true, phone: '0600', email: 'a@b.c',
  hours: { open: '09:00', close: '18:00', days: [1, 6] },
  profile: { state: 'published', displayName: 'Centre Dentaire Dali', country: 'Morocco', countryCode: 'MA', city: 'Salé', slug: 'dali', website: 'javascript:alert(1)', ...over },
});

describe('publicRecord (local preview)', () => {
  it('never carries private business or invoice data', () => {
    const json = JSON.stringify(publicRecord(clinic(), 'en'));
    for (const secret of ['ICE123', 'RIB 999', 'secret', 'legalName', 'taxId', 'a@b.c']) expect(json).not.toContain(secret);
    expect(json).toContain('Centre Dentaire Dali');
  });
  it('builds the path, drops unsafe links and maps weekdays', () => {
    const r = publicRecord(clinic(), 'en')!;
    expect(r.path).toBe('/clinics/morocco/sale/dali'); expect(r.website).toBeUndefined();
    expect(Object.keys(r.hours!).sort()).toEqual(['mon', 'sat']);
  });
  it('needs a slug, country and city', () => expect(publicRecord(clinic({ slug: undefined }), 'en')).toBeNull());
});

describe('parseClinic (backend answer)', () => {
  const api = { name: 'Cabinet', path: '/clinics/morocco/fes/cabinet', website: 'javascript:x', instagram: 'https://instagram.com/c', otherLinks: [{ label: 'Blog', url: 'https://b.test' }, { label: 'Bad', url: 'data:text/html,x' }],
    specialties: [{ id: 'orthodontics', label: 'Orthodontie' }, { nope: 1 }], services: [{ id: 'braces', label: 'Appareils', priceFrom: 3000, priceTo: 'x' }],
    openingHours: { mon: [{ open: '09:00', close: '12:00' }, { open: '25:00', close: '26:00' }], xyz: [{ open: '09:00', close: '10:00' }] }, lat: 34, lng: 'x', gallery: ['https://i.test/a.jpg', 'javascript:1'] };
  it('keeps valid parts and drops the rest', () => {
    const r = parseClinic(api, 'fr')!;
    expect(r.website).toBeUndefined(); expect(r.instagram).toBe('https://instagram.com/c'); expect(r.otherLinks).toEqual([{ label: 'Blog', url: 'https://b.test/' }]);
    expect(r.specialties).toEqual([{ id: 'orthodontics', label: 'Orthodontie' }]); expect(r.services[0]).toMatchObject({ id: 'braces', priceFrom: 3000, priceTo: undefined });
    expect(r.hours).toEqual({ mon: [{ open: '09:00', close: '12:00' }] }); expect(r.lat).toBe(34); expect(r.lng).toBeUndefined(); expect(r.gallery).toEqual(['https://i.test/a.jpg']);
  });
  it('refuses an answer without a clinic path', () => { expect(parseClinic({ name: 'x', path: '/admin' }, 'en')).toBeNull(); expect(parseClinic(null, 'en')).toBeNull(); });
});
