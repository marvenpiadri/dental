import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

vi.mock('@angular/ssr', () => ({ AngularAppEngine: class { async handle(): Promise<Response> { return new Response('CRM-SSR', { headers: { 'Content-Type': 'text/html' } }); } } }));

/**
 * The whole Worker request flow against the REAL build output (run `npm run build` first; skipped when dist/ is absent).
 * Cloudflare is emulated only where it is not our code: static assets are served before the Worker unless wrangler.jsonc
 * `assets.run_worker_first` lists the path, and the asset service adds the trailing slash and drops `.html`.
 */
const dist = join(process.cwd(), 'dist/calendar-app/browser');
const built = existsSync(join(dist, '_site/index.html'));
const wrangler = JSON.parse(readFileSync(join(process.cwd(), 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
const first: string[] = wrangler.assets.run_worker_first;
const workerFirst = (p: string): boolean => first.some((g) => (g.endsWith('/*') ? p.startsWith(g.slice(0, -1)) : g === p));
const file = (p: string): string | null => { const f = join(dist, p); return existsSync(f) && statSync(f).isFile() ? f : null; };

function asset(path: string, req: Request): Response | null {
  const exact = file(path), withHtml = file(`${path}.html`), idx = file(`${path.replace(/\/?$/, '/')}index.html`);
  if (exact) return new Response(readFileSync(exact));
  if (withHtml) return new Response(readFileSync(withHtml));
  if (path.endsWith('/') && idx) return new Response(readFileSync(idx));
  if (idx) return new Response(null, { status: 307, headers: { location: new URL(`${path}/`, req.url).href } });
  return null;
}

describe.skipIf(!built)('Worker request flow on the built assets', () => {
  let worker: { fetch(req: Request, env: unknown): Promise<Response> };
  const ASSETS = { fetch: async (req: Request) => asset(new URL(req.url).pathname, req) ?? new Response('not found', { status: 404 }) };
  const env = { ASSETS, APP_ORIGIN: 'https://dontalist.com' }; // no PUBLIC_API_URL: the API address is derived from the site's domain
  const realFetch = globalThis.fetch;

  beforeAll(async () => {
    worker = (await import('./server')).default;
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const u = String(input instanceof Request ? input.url : input);
      if (u.startsWith('https://api.dontalist.com/v1/auth/me')) return new Response(/sid=ok/.test(String(new Headers(init?.headers).get('cookie'))) ? '{}' : '', { status: /sid=ok/.test(String(new Headers(init?.headers).get('cookie'))) ? 200 : 401 });
      return realFetch(input, init);
    });
  });
  afterAll(() => vi.unstubAllGlobals());

  /** What the browser gets from the edge: an asset when one matches and the path is not worker-first, otherwise the Worker. */
  async function edge(host: string, path: string, cookie = ''): Promise<Response> {
    const req = new Request(`https://${host}${path}`, { headers: cookie ? { cookie } : {} });
    return (!workerFirst(path) && asset(path, req)) || worker.fetch(req, env);
  }
  const text = (p: string): string => readFileSync(join(dist, p), 'utf8');

  it('answers /config.json with the API address on every host, so the static empty default never reaches production', async () => {
    for (const host of ['app.dontalist.com', 'dontalist.com']) {
      const r = await edge(host, '/config.json');
      expect([r.status, await r.json()], host).toEqual([200, { apiUrl: 'https://api.dontalist.com' }]);
    }
    expect(JSON.parse(text('config.json')).apiUrl).toBe(''); // the build's own file is the local-dev default
  });

  it('ships the files the Worker depends on', () => {
    for (const f of ['_site/index.html', '_site/index.csr.html', '_site/en/index.html', '_site/fr/index.html', '_site/robots.txt', '_site/sitemap.xml', 'index.csr.html', 'ngsw-worker.js', 'ngsw.json']) expect(file(f), f).not.toBeNull();
  });

  it('dontalist.com/ and www serve the public site home, not the CRM', async () => {
    for (const host of ['dontalist.com', 'www.dontalist.com']) {
      const r = await edge(host, '/');
      expect(r.status).toBe(200);
      expect(r.headers.get('location')).toBeNull();
      expect(await r.text()).toBe(text('_site/index.html'));
    }
  });

  it('serves /en/ and /fr/ (and adds the slash without leaking /_site)', async () => {
    expect(await (await edge('dontalist.com', '/en/')).text()).toBe(text('_site/en/index.html'));
    expect(await (await edge('dontalist.com', '/fr/')).text()).toBe(text('_site/fr/index.html'));
    const r = await edge('dontalist.com', '/en');
    expect(r.status).toBe(307);
    expect(r.headers.get('location')).toBe('https://dontalist.com/en/');
  });

  it('serves the site CSS, JS and images referenced by its home page', async () => {
    const html = text('_site/index.html');
    const refs = [...html.matchAll(/(?:src|href)="\/?((?:main|styles|chunk)-[\w-]+\.(?:js|css))"/g)].map((m) => `/${m[1]}`);
    expect(refs.length).toBeGreaterThan(0);
    for (const p of refs) { const r = await edge('dontalist.com', p); expect(r.status, p).toBe(200); expect(await r.text(), p).toBe(text(`_site${p}`)); }
    for (const p of ['/logo.png', '/favicon.ico', '/shots/today.webp']) expect((await edge('dontalist.com', p)).status, p).toBe(200);
    expect((await edge('dontalist.com', '/robots.txt')).status).toBe(200);
  });

  it('never sends the public domain to the CRM: /today and unknown paths give the site shell', async () => {
    for (const p of ['/today', '/login', '/nope']) {
      const r = await edge('dontalist.com', p);
      expect(r.status, p).toBe(200);
      expect(r.headers.get('location'), p).toBeNull();
      expect(await r.text(), p).toBe(text('_site/index.csr.html'));
    }
  });

  it('removes the old CRM service worker on the public domain, but not on the app', async () => {
    const apex = await (await edge('dontalist.com', '/ngsw-worker.js')).text();
    expect(apex).toContain('c.navigate');
    expect(apex).not.toBe(text('ngsw-worker.js'));
    expect(await (await edge('app.dontalist.com', '/ngsw-worker.js')).text()).toBe(text('ngsw-worker.js'));
  });

  it('app.dontalist.com/: signed out goes to the public home, signed in stays in the CRM', async () => {
    const out = await edge('app.dontalist.com', '/');
    expect([out.status, out.headers.get('location')]).toEqual([302, 'https://dontalist.com/']);
    const inn = await edge('app.dontalist.com', '/', 'sid=ok');
    expect([inn.status, await inn.text()]).toEqual([200, 'CRM-SSR']);
  });

  it('app.dontalist.com serves the CRM pages and its own files, and does not redirect to dontalist.com/today', async () => {
    for (const p of ['/today', '/login', '/patients']) { const r = await edge('app.dontalist.com', p); expect([r.status, r.headers.get('location')], p).toEqual([200, null]); expect(await r.text()).toBe('CRM-SSR'); }
    const js = (text('index.csr.html').match(/main-[\w-]+\.js/) ?? [''])[0];
    expect(await (await edge('app.dontalist.com', `/${js}`)).text()).toBe(text(js));
  });

  it('the CRM service worker lets / reach the network (so the Worker redirect runs for returning visitors)', () => {
    const nav = JSON.parse(text('ngsw.json')).navigationUrls as { positive: boolean; regex: string }[];
    const hits = (p: string): boolean => nav.reduce((on, u) => (new RegExp(u.regex).test(p) ? u.positive : on), false);
    expect(hits('/')).toBe(false);
    expect(hits('/today')).toBe(true);
  });
});
