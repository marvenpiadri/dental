import type { Env } from './env.server';
import { siteOrigin } from './public-source.server';

type Assets = Env['ASSETS'];

/** dontalist.com and www show the public site (prerendered by `ng build site`, copied to /_site/ by `npm run build`); every other host is the CRM. */
export const isSiteHost = (host: string, env: Pick<Env, 'APP_ORIGIN'>): boolean => { const h = new URL(siteOrigin(env)).host; return host === h || host === `www.${h}`; };

const REMOVE_OLD_WORKER = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url); // open tabs reload without a worker
})()));
`;

export async function siteAsset(req: Request, assets: Assets, url: URL): Promise<Response> {
  const get = async (path: string): Promise<Response> => {
    const res = await assets.fetch(new Request(new URL(path, url), req));
    const to = res.headers.get('location');
    if (!to) return res;
    const out = new Response(res.body, res); // the asset service redirects (trailing slash); hide the /_site prefix from visitors
    out.headers.set('location', to.replace('/_site/', '/').replace(/\/_site$/, '/'));
    return out;
  };
  // Browsers that opened this domain while it still served the CRM hold its service worker, which keeps showing the CRM shell: answer its update check with a worker that removes itself (not a build file, so nothing can be missing).
  if (url.pathname === '/ngsw-worker.js') return new Response(REMOVE_OLD_WORKER, { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' } });
  const res = await get(`/_site${url.pathname}`);
  // Unknown page paths fall back to the site's client shell (it sends them home); a missing file stays a 404.
  return res.status === 404 && !/\.[a-z0-9]+$/i.test(url.pathname) ? get('/_site/index.csr') : res;
}
