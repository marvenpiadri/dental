import type { Env } from './env.server';
import { PublicLookup, parseClinic } from './app/denteus/rules/public-record';

/** Public clinic pages come from the backend's public API (no sign-in, no private fields). A backend that does not answer throws: the caller returns 503 so a page is never cached or de-indexed as a 404 by mistake. */
/** The API's address: PUBLIC_API_URL when set, otherwise api.<the site's domain> (dontalist.com -> https://api.dontalist.com). Empty when neither applies (local dev). */
export const apiOrigin = (env: Pick<Env, 'PUBLIC_API_URL' | 'APP_ORIGIN'>): string => {
  const set = (env.PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (/^https?:\/\//.test(set)) return set;
  const o = new URL(siteOrigin(env));
  return o.protocol === 'https:' && o.hostname.includes('.') ? `https://api.${o.hostname.replace(/^www\./, '')}` : '';
};

const base = (env: Pick<Env, 'PUBLIC_API_URL' | 'APP_ORIGIN'>): string => {
  const u = apiOrigin(env);
  if (!u) throw new Error('PUBLIC_API_URL is not set');
  return `${u}/v1/public`;
};

export async function loadPublicClinic(env: Pick<Env, 'PUBLIC_API_URL' | 'APP_ORIGIN'>, country: string, city: string, slug: string, lang: 'en' | 'fr'): Promise<PublicLookup> {
  const r = await fetch(`${base(env)}/clinics/${encodeURIComponent(country)}/${encodeURIComponent(city)}/${encodeURIComponent(slug)}?lang=${lang}`, { headers: { Accept: 'application/json' } });
  if (r.status === 404) return { kind: 'none' };
  if (!r.ok) throw new Error(`public API answered ${r.status}`);
  const j = (await r.json()) as { redirectTo?: unknown };
  if (typeof j.redirectTo === 'string') return /^\/clinics\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/.test(j.redirectTo) ? { kind: 'redirect', to: j.redirectTo } : { kind: 'none' };
  const clinic = parseClinic(j, lang);
  return clinic ? { kind: 'found', clinic } : { kind: 'none' };
}

export async function loadSitemap(env: Pick<Env, 'PUBLIC_API_URL' | 'APP_ORIGIN'>): Promise<{ path: string; updatedAt?: string }[]> {
  const r = await fetch(`${base(env)}/sitemap`, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`public API answered ${r.status}`);
  const items = ((await r.json()) as { items?: { path?: unknown; updatedAt?: unknown }[] }).items ?? [];
  return items.flatMap((i) => (typeof i.path === 'string' && /^\/clinics\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/.test(i.path) ? [{ path: i.path, updatedAt: typeof i.updatedAt === 'string' ? i.updatedAt : undefined }] : []));
}

export const siteOrigin = (env: Pick<Env, 'APP_ORIGIN'>): string => (env.APP_ORIGIN ?? 'https://dontalist.com').replace(/\/$/, '');
