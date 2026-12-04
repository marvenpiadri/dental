import type { PublicLookup } from './app/denteus/rules/public-record';

/** Bindings of the site Worker (wrangler.jsonc vars and secrets). The Worker only renders pages; all clinic data lives in the separate API. */
export interface Env {
  /** Absolute public origin, e.g. https://dontalist.com. Used for the sitemap and robots.txt. */
  APP_ORIGIN?: string;
  /** The API's address (no trailing slash): public clinic pages and the sign-in check for the Maps link import. */
  PUBLIC_API_URL?: string;
  GOOGLE_MAPS_SERVER_KEY?: string;
  /** Static assets (wrangler `assets.binding`): the CRM build, plus the public site's prerendered pages under /_site. */
  ASSETS: { fetch(req: Request): Promise<Response> };
}
/** Passed to Angular SSR as requestContext: two loaders and the origin, never the Env, so no secret can reach a rendered page. */
export interface SsrContext { origin: string; loadClinic: (country: string, city: string, slug: string, lang: 'en' | 'fr') => Promise<PublicLookup> }
