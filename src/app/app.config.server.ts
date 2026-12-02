import { mergeApplicationConfig, ApplicationConfig, REQUEST_CONTEXT, inject } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { PUBLIC_CLINIC, SITE_ORIGIN } from './denteus/public/public-source';
import type { SsrContext } from '../env.server';

/** The Worker hands each render its own context (origin, clinic loader); nothing is read from process or module state. */
const ctx = () => inject(REQUEST_CONTEXT, { optional: true }) as SsrContext | null;
const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: PUBLIC_CLINIC, useFactory: () => ctx()?.loadClinic ?? (() => Promise.resolve({ kind: 'none' as const })) },
    { provide: SITE_ORIGIN, useFactory: () => ctx()?.origin ?? 'https://dontalist.com' },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
