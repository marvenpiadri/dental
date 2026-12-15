import { afterEach, describe, expect, it, vi } from 'vitest';
import { followLink } from '../../../maps-link.server';
import { isMapsHost, isShortLink, parseMapsLink } from './maps-link';

describe('parseMapsLink', () => {
  it('reads the pin, not the map centre', () => {
    const r = parseMapsLink('https://www.google.com/maps/place/Centre+Dentaire+Dali/@34.0600,-6.8000,17z/data=!3m1!4b1!4m6!3m5!1s0xabc:0xdef!8m2!3d34.0531!4d-6.7985!16s');
    expect(r).toEqual({ lat: 34.0531, lng: -6.7985, name: 'Centre Dentaire Dali' });
  });
  it('falls back to the map centre and to query parameters', () => {
    expect(parseMapsLink('https://www.google.com/maps/@34.05,-6.79,15z')).toEqual({ lat: 34.05, lng: -6.79 });
    expect(parseMapsLink('https://www.google.com/maps/search/?api=1&query=34.05%2C-6.79&query_place_id=ChIJabc')).toEqual({ lat: 34.05, lng: -6.79, placeId: 'ChIJabc' });
    expect(parseMapsLink('https://maps.google.com/?q=48.85,2.35')).toEqual({ lat: 48.85, lng: 2.35 });
  });
  it('handles negative and accented values', () => expect(parseMapsLink('https://www.google.com/maps/place/Caf%C3%A9+Z%C3%A9/@-33.9,18.4,17z')).toEqual({ lat: -33.9, lng: 18.4, name: 'Café Zé' }));
  it('rejects other sites, other schemes and out-of-range numbers', () => {
    expect(parseMapsLink('https://evil.com/maps/@34,-6,17z')).toBeNull();
    expect(parseMapsLink('javascript:alert(1)')).toBeNull();
    expect(parseMapsLink('https://www.google.com/maps/@95,-6,17z')).toBeNull();
    expect(parseMapsLink('not a link')).toBeNull();
  });
  it('gives nothing for a short link until it is followed', () => expect(parseMapsLink('https://maps.app.goo.gl/AbCd123')).toBeNull());
});

describe('hosts', () => {
  it('allows only Google hosts', () => {
    for (const h of ['www.google.com', 'google.fr', 'maps.google.com', 'maps.app.goo.gl', 'goo.gl', 'share.google']) expect(isMapsHost(h)).toBe(true);
    for (const h of ['evil.com', 'google.com.evil.com', 'goo.gl.evil.com', 'share.google.evil.com', 'evilshare.google', 'localhost', '127.0.0.1']) expect(isMapsHost(h)).toBe(false);
  });
  it('knows which links must be followed', () => {
    expect(isShortLink(new URL('https://share.google/k1WrMipGL1SyqbLt9'))).toBe(true);
    expect(isShortLink(new URL('https://maps.app.goo.gl/x'))).toBe(true);
    expect(isShortLink(new URL('https://www.google.com/maps/@1,2,3z'))).toBe(false);
  });
});

describe('followLink', () => {
  const place = 'https://www.google.com/maps/place/Cabinet/@34.0,-6.8,17z/data=!3d34.0531!4d-6.7985';
  const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } });
  const stub = (steps: Record<string, Response | Error>) => {
    const seen: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: URL) => { seen.push(u.href); const r = steps[u.href]; if (r instanceof Error) throw r; return r ?? new Response(null, { status: 404 }); }));
    return seen;
  };
  afterEach(() => vi.unstubAllGlobals());

  it('resolves a share.google link through its redirects to the place', async () => {
    const seen = stub({ 'https://share.google/k1WrMipGL1SyqbLt9': redirect('https://maps.app.goo.gl/AbC'), 'https://maps.app.goo.gl/AbC': redirect(place) });
    expect((await followLink('https://share.google/k1WrMipGL1SyqbLt9'))?.href).toBe(place);
    expect(seen).toHaveLength(2);
  });
  it('resolves a maps.app.goo.gl link and returns a standard Maps link without fetching', async () => {
    const seen = stub({ 'https://maps.app.goo.gl/x': redirect(place) });
    expect((await followLink('https://maps.app.goo.gl/x'))?.href).toBe(place);
    seen.length = 0; stub({});
    expect((await followLink(place))?.href).toBe(place);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('unwraps a consent page to the link it continues to', async () => {
    stub({ 'https://share.google/c': redirect('https://consent.google.com/m?continue=' + encodeURIComponent(place)) });
    expect((await followLink('https://share.google/c'))?.href).toBe(place);
  });
  it('refuses non-Google links and non-https links without fetching', async () => {
    stub({});
    for (const u of ['https://evil.com/x', 'http://share.google/x', 'https://share.google.evil.com/x', 'ftp://share.google/x', 'nonsense']) expect(await followLink(u)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('stops when a redirect leaves Google or downgrades to http', async () => {
    const seen = stub({ 'https://share.google/a': redirect('https://evil.com/steal'), 'https://share.google/b': redirect('http://maps.app.goo.gl/x') });
    expect(await followLink('https://share.google/a')).toBeNull();
    expect(await followLink('https://share.google/b')).toBeNull();
    expect(seen).toEqual(['https://share.google/a', 'https://share.google/b']);
  });
  it('gives up after six hops and on a timeout', async () => {
    const loop: Record<string, Response> = {};
    for (let i = 0; i < 12; i++) loop[`https://share.google/h${i}`] = redirect(`https://share.google/h${i + 1}`);
    const seen = stub(loop);
    expect(await followLink('https://share.google/h0')).toBeNull();
    expect(seen.length).toBeLessThanOrEqual(6);
    stub({ 'https://share.google/t': new DOMException('timeout', 'TimeoutError') as unknown as Error });
    await expect(followLink('https://share.google/t')).rejects.toBeTruthy();
  });
  it('gives nothing when the link ends without coordinates or a place', async () => {
    stub({ 'https://share.google/n': new Response(null, { status: 200 }) });
    expect(await followLink('https://share.google/n')).toBeNull();
  });
});
