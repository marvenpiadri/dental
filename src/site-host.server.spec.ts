import { isSiteHost, siteAsset } from './site-host.server';

// The delivery of real files is tested against the built assets in worker-flow.spec.ts; this covers the host rule and the worker-removal script.
const env = { APP_ORIGIN: 'https://dontalist.com' };

describe('which host is the public site', () => {
  it('knows the apex and www, not the app or workers.dev', () => {
    expect(isSiteHost('dontalist.com', env)).toBe(true);
    expect(isSiteHost('www.dontalist.com', env)).toBe(true);
    expect(isSiteHost('app.dontalist.com', env)).toBe(false);
    expect(isSiteHost('dental.yadeusllc.workers.dev', env)).toBe(false);
  });
});

describe('the old CRM service worker on the public domain', () => {
  it('is answered by a script that clears its caches, unregisters and reloads open tabs', async () => {
    const url = new URL('https://dontalist.com/ngsw-worker.js');
    const r = await siteAsset(new Request(url), { fetch: async () => new Response('unused') }, url);
    const js = await r.text();
    expect(r.headers.get('content-type')).toContain('javascript');
    expect(r.headers.get('cache-control')).toBe('no-cache');
    for (const needle of ['skipWaiting', 'caches.delete', 'unregister()', 'c.navigate']) expect(js).toContain(needle);
  });
});
