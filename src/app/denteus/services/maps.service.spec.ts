import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MapsService } from './maps.service';
import { API_CONFIG } from '../../core/api/api-config';

describe('MapsService.fromLink errors', () => {
  const full = 'https://www.google.com/maps/place/X/@33.5731,-7.5898,17z';
  beforeEach(() => TestBed.configureTestingModule({ providers: [{ provide: API_CONFIG, useValue: { url: 'https://api.test' } }] }));
  afterEach(() => vi.unstubAllGlobals());
  const reply = (status: number) => vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status })));

  it.each([[401, 'signin'], [429, 'rate'], [422, 'bad'], [502, 'google']] as const)('server %i gives %s', async (status, error) => {
    reply(status);
    expect(await TestBed.inject(MapsService).fromLink(full, 'en')).toEqual({ error });
  });

  it('asks the API with the session cookie, not the app host', async () => {
    const f = vi.fn().mockResolvedValue(new Response('{"lat":1,"lng":2}', { status: 200 })); vi.stubGlobal('fetch', f);
    await TestBed.inject(MapsService).fromLink(full, 'en');
    expect(String(f.mock.calls[0][0])).toMatch(/^https:\/\/api\.test\/v1\/maps-link\?u=/);
    expect(f.mock.calls[0][1]).toMatchObject({ credentials: 'include' });
  });

  it('reads a full link locally when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const r = await TestBed.inject(MapsService).fromLink(full, 'en');
    expect('link' in r && r.link.lat).toBeCloseTo(33.5731);
  });

  it('a short link needs the server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    expect(await TestBed.inject(MapsService).fromLink('https://maps.app.goo.gl/abc', 'en')).toEqual({ error: 'google' });
  });
});
