import { isSiteHost, siteAsset } from './site-host.server';

/** A fake asset store: the CRM's files at the root, the public site's under /_site, like dist/calendar-app/browser after `npm run build`. */
const files: Record<string, string> = {
  '/_site/index.html': 'SITE-CHOOSE', '/_site/en/index.html': 'SITE-EN', '/_site/fr/index.html': 'SITE-FR', '/_site/index.csr.html': 'SITE-SHELL',
  '/_site/main-site.js': 'SITE-JS', '/_site/logo.png': 'SITE-LOGO', '/_site/robots.txt': 'SITE-ROBOTS',
  '/main-crm.js': 'CRM-JS', '/safety-worker.js': 'KILL-SWITCH', '/ngsw-worker.js': 'CRM-SW',
};
const assets = { async fetch(req: Request): Promise<Response> {
  const p = new URL(req.url).pathname;
  const dir = p.replace(/\/+$/, '');
  if (p in files) return new Response(files[p]);
  if (p === '/_site/index.csr') return new Response(files['/_site/index.csr.html']);
  if (!p.endsWith('/') && `${dir}/index.html` in files) return new Response(null, { status: 307, headers: { location: `${dir}/` } }); // the asset service adds the trailing slash
  const withIndex = `${dir}/index.html`;
  return withIndex in files ? new Response(files[withIndex]) : new Response('nope', { status: 404 });
} };
const env = { APP_ORIGIN: 'https://dontalist.com' };
const get = (path: string) => { const url = new URL(`https://dontalist.com${path}`); return siteAsset(new Request(url), assets, url); };

describe('which host is the public site', () => {
  it('knows the apex and www, not the app or workers.dev', () => {
    expect(isSiteHost('dontalist.com', env)).toBe(true);
    expect(isSiteHost('www.dontalist.com', env)).toBe(true);
    expect(isSiteHost('app.dontalist.com', env)).toBe(false);
    expect(isSiteHost('dental.yadeusllc.workers.dev', env)).toBe(false);
  });
});

describe('public-site delivery on dontalist.com', () => {
  it('serves the site home at / from /_site, never the CRM', async () => { expect(await (await get('/')).text()).toBe('SITE-CHOOSE'); });
  it('serves the language pages', async () => {
    expect(await (await get('/en/')).text()).toBe('SITE-EN');
    expect(await (await get('/fr/')).text()).toBe('SITE-FR');
  });
  it('adds the trailing slash without showing /_site', async () => {
    const r = await get('/en');
    expect(r.status).toBe(307);
    expect(r.headers.get('location')).toBe('/en/');
  });
  it('serves the site files (js, images, robots)', async () => {
    expect(await (await get('/main-site.js')).text()).toBe('SITE-JS');
    expect(await (await get('/logo.png')).text()).toBe('SITE-LOGO');
    expect(await (await get('/robots.txt')).text()).toBe('SITE-ROBOTS');
  });
  it('sends unknown pages to the site shell but keeps a missing file a 404', async () => {
    expect(await (await get('/nope')).text()).toBe('SITE-SHELL');
    expect((await get('/missing.js')).status).toBe(404);
  });
  it('does not expose the CRM build', async () => { expect((await get('/main-crm.js')).status).toBe(404); });
  it('answers the CRM service worker update check with the self-removing worker', async () => { expect(await (await get('/ngsw-worker.js')).text()).toBe('KILL-SWITCH'); });
});
