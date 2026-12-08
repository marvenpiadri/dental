import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type Theme = 'system' | 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly theme = signal<Theme>(this.read());
  private readonly systemDark = signal(false);
  /** The look actually on screen: 'system' follows the device. */
  readonly resolved = computed<'light' | 'dark'>(() => (this.theme() === 'system' ? (this.systemDark() ? 'dark' : 'light') : (this.theme() as 'light' | 'dark')));

  constructor() {
    if (!this.browser) return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    this.systemDark.set(mq.matches);
    mq.addEventListener('change', (e) => this.systemDark.set(e.matches));
  }

  private read(): Theme {
    if (!this.browser) return 'system';
    try { const t = localStorage.getItem('ds-theme'); return t === 'light' || t === 'dark' ? t : 'system'; } catch { return 'system'; }
  }
  set(t: Theme): void {
    this.theme.set(t);
    if (!this.browser) return;
    const el = document.documentElement;
    if (t === 'system') delete el.dataset['theme']; else el.dataset['theme'] = t;
    try { if (t === 'system') localStorage.removeItem('ds-theme'); else localStorage.setItem('ds-theme', t); } catch { /* private mode: the choice lasts for this visit */ }
  }
}
