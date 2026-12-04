import { AngularAppEngine } from '@angular/ssr';
import type { Env, SsrContext } from './env.server';
import { loadPublicClinic, loadSitemap, siteOrigin } from './public-source.server';
import { importLink, rateLimited } from './maps-link.server';

/**
 * Cloudflare Worker entry. One Worker serves the small server-only routes below and Angular SSR (the API is a separate service);
 * static files are served by the assets binding before this code runs. No Node server, no Express, no process.env.
 */
const angular = new AngularAppEngine();
const APP_PREFIXES = ['/today', '/calendar', '/patients', '/practice', '/reports', '/setup', '/preview'];
const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

const text = (body: string, type: string, extra: HeadersInit = {}): Response => new Response(body, { headers: { 'Content-Type': `${type}; charset=utf-8`, ...extra } });

/** dontalist.com and www show the public site (prerendered by `ng build site`, copied to /_site/ by `npm run build`); every other host is the CRM. */
const isSiteHost = (host: string, env: Env): boolean => { const h = new URL(siteOrigin(env)).host; return host === h || host === `www.${h}`; };

async function siteAsset(req: Request, env: Env, url: URL): Promise<Response> {
  const get = async (path: string): Promise<Response> => {
    const res = await env.ASSETS.fetch(new Request(new URL(`/_site${path}`, url), req));
    const to = res.headers.get('location');
    if (!to) return res;
    const out = new Response(res.body, res); // the asset service redirects (trailing slash); hide the /_site prefix from visitors
    out.headers.set('location', to.replace('/_site/', '/').replace(/\/_site$/, '/'));
    return out;
  };
  const res = await get(url.pathname);
  // Unknown page paths fall back to the site's client shell (it sends them home); a missing file stays a 404.
  return res.status === 404 && !/\.[a-z0-9]+$/i.test(url.pathname) ? get('/index.csr') : res;
}

async function serverRoute(req: Request, env: Env, url: URL): Promise<Response | null> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return null;
  if (url.pathname === '/healthz') return json({ status: 'ok' });
  if (url.pathname === '/robots.txt') {
    return text(`User-agent: *\nAllow: /clinics/\n${[...APP_PREFIXES, '/login'].map((p) => `Disallow: ${p}`).join('\n')}\n\nSitemap: ${siteOrigin(env)}/sitemap.xml\n`, 'text/plain');
  }
  if (url.pathname === '/sitemap.xml') {
    const day = (v?: string): string => { const t = v ? Date.parse(v) : NaN; return Number.isNaN(t) ? '' : `<lastmod>${new Date(t).toISOString().slice(0, 10)}</lastmod>`; };
    let items: Awaited<ReturnType<typeof loadSitemap>>;
    try { items = await loadSitemap(env); } catch (e) { console.error(JSON.stringify({ level: 'error', msg: 'sitemap', error: String(e) })); return new Response('Temporarily unavailable.', { status: 503, headers: { 'Retry-After': '300', 'Cache-Control': 'no-store' } }); }
    const urls = items.map((r) => `  <url><loc>${siteOrigin(env)}${r.path}</loc>${day(r.updatedAt)}</url>`).join('\n');
    return text(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, 'application/xml', { 'Cache-Control': 'public, max-age=300' });
  }
  return null;
}

/** Asks the API whether the visitor's session cookie is valid (the cookie is forwarded, never read here). */
async function signedIn(req: Request, env: Env): Promise<boolean> {
  const cookie = req.headers.get('cookie'), api = (env.PUBLIC_API_URL ?? '').replace(/\/+$/, '');
  if (!cookie || !/^https?:\/\//.test(api)) return false;
  try { return (await fetch(`${api}/v1/auth/me`, { headers: { cookie, Accept: 'application/json' }, signal: AbortSignal.timeout(4000) })).ok; } catch { return false; }
}

/** Reads a pasted Google Maps link for the clinic profile form. Stateless; needs a signed-in person so the geocoding key cannot be used by strangers. */
async function mapsLink(req: Request, env: Env, url: URL): Promise<Response> {
  if (!(await signedIn(req, env))) return json({ error: { code: 'unauthenticated', message: 'Sign in first.' } }, 401);
  if (rateLimited(req.headers.get('cf-connecting-ip') ?? 'unknown')) return json({ error: { code: 'rate_limited', message: 'Too many imports.' } }, 429);
  const raw = (url.searchParams.get('u') ?? '').slice(0, 2000), lang = url.searchParams.get('lang') === 'fr' ? 'fr' : 'en';
  try { const r = await importLink(raw, lang, env.GOOGLE_MAPS_SERVER_KEY); return r ? json(r) : json({ error: { code: 'link', message: 'Not a Google Maps link.' } }, 422); }
  catch { return json({ error: { code: 'google', message: 'Google did not answer.' } }, 502); }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    try {
      if (isSiteHost(url.hostname, env)) return await siteAsset(req, env, url);
      if (url.pathname === '/api/maps-link') return await mapsLink(req, env, url);
      // The app's front door is the public home page; only a signed-in person goes straight to the day. Skipped when the home page would be this same origin (no loop).
      if (url.pathname === '/' && req.method === 'GET') {
        const home = siteOrigin(env);
        if (home !== url.origin && !(await signedIn(req, env))) return Response.redirect(`${home}/`, 302);
      }
      const direct = await serverRoute(req, env, url);
      if (direct) return direct;

      // A backend outage must not look like "this clinic does not exist": the page would be cached or de-indexed as a 404.
      let backendDown = false;
      const context: SsrContext = { origin: siteOrigin(env),
        loadClinic: (country, city, slug, lang) => loadPublicClinic(env, country, city, slug, lang).catch((e) => { backendDown = true; console.error(JSON.stringify({ level: 'error', msg: 'public_clinic', error: String(e) })); return { kind: 'none' as const }; }) };
      const res = await angular.handle(req, context);
      if (backendDown) return new Response('Temporarily unavailable.', { status: 503, headers: { 'Retry-After': '30', 'Cache-Control': 'no-store' } });
      if (!res) return new Response('Not found', { status: 404 });
      const out = new Response(res.body, res);
      out.headers.set('X-Content-Type-Options', 'nosniff'); out.headers.set('X-Frame-Options', 'DENY'); out.headers.set('Referrer-Policy', 'same-origin');
      return out;
    } catch (e) {
      console.error(JSON.stringify({ level: 'error', msg: 'unhandled', path: url.pathname, error: e instanceof Error ? e.message : String(e) }));
      return new Response('Something went wrong.', { status: 500 });
    }
  },
};
