import { InjectionToken } from '@angular/core';
import { PublicLookup } from '../rules/public-record';

export type ClinicLoader = (country: string, city: string, slug: string, lang: 'en' | 'fr') => Promise<PublicLookup>;

/** Where a public clinic page comes from. The browser has none (the answer arrives through TransferState); the server asks the backend's public API through its own loader. */
export const PUBLIC_CLINIC = new InjectionToken<ClinicLoader>('PUBLIC_CLINIC', { providedIn: 'root', factory: () => () => Promise.resolve({ kind: 'none' }) });

/** The site's address for canonical links and the sitemap. Set `APP_ORIGIN` on the server. */
export const SITE_ORIGIN = new InjectionToken<string>('SITE_ORIGIN', { providedIn: 'root', factory: () => 'https://dontalist.com' });
