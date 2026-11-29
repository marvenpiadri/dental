import { describe, expect, it } from 'vitest';
import { completeness, hoursProblem, parseMapsLink } from './profile-builder-rules';

const none = { specialties: [], languages: [], services: [] };
describe('completeness', () => {
  it('an empty profile is blocked on every required part', () => {
    const c = completeness({}, none); expect(c.done).toBe(0); expect(c.blockers.sort()).toEqual(['address', 'city', 'contact', 'description', 'slug', 'specialties']);
  });
  it('optional parts count toward completion but never block publishing', () => {
    const p = { description: 'x'.repeat(40), countryCode: 'MA', city: 'Fès', address: 'Rue 1', phone: '+2126', slug: 'abc' }, c = completeness(p, { ...none, specialties: ['orthodontics'] });
    expect(c.blockers).toEqual([]); expect(c.missing).toEqual(['dentist', 'coordinates', 'languages', 'services', 'hours']); expect(c.done).toBe(6);
  });
  it('a description under 40 characters does not count', () => expect(completeness({ description: 'short' }, none).missing).toContain('description'));
});

describe('parseMapsLink', () => {
  it('reads the usual Google Maps shapes', () => {
    expect(parseMapsLink('https://www.google.com/maps/place/X/@34.0331,-5.0003,17z/data=!3m1')).toEqual({ lat: 34.0331, lng: -5.0003 });
    expect(parseMapsLink('https://www.google.com/maps/place/X/data=!4m6!3d33.9716!4d-6.8498')).toEqual({ lat: 33.9716, lng: -6.8498 });
    expect(parseMapsLink('https://maps.google.com/?q=34.03,-5.0')).toEqual({ lat: 34.03, lng: -5 });
    expect(parseMapsLink('34.03, -5.00')).toEqual({ lat: 34.03, lng: -5 });
  });
  it('refuses links with no position and out-of-range numbers', () => { expect(parseMapsLink('https://maps.app.goo.gl/abc')).toBeNull(); expect(parseMapsLink('99.1, 200.2')).toBeNull(); });
});

describe('hoursProblem', () => {
  it('accepts a day with a lunch break', () => expect(hoursProblem({ mon: [{ open: '09:00', close: '12:00' }, { open: '14:00', close: '18:00' }] })).toBeNull());
  it('finds the first bad day', () => {
    expect(hoursProblem({ mon: [{ open: '09:00', close: '09:00' }] })).toBe('mon');
    expect(hoursProblem({ tue: [{ open: '09:00', close: '13:00' }, { open: '12:00', close: '18:00' }] })).toBe('tue');
  });
});
