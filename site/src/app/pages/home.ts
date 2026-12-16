import { ChangeDetectionStrategy, Component, PLATFORM_ID, afterNextRender, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SiteService } from '../core/site-service';
import { APP_URL, AVAILABLE } from '../core/site';
import { Jaw } from '../layout/jaw';
import { Implant } from '../layout/implant';
import { Braces } from '../layout/braces';
import { Chart } from '../layout/chart';
import { ScheduleDemo } from '../layout/schedule-demo';
import { Laptop, LaptopScreenItem } from '../layout/laptop';
import { ThemeService } from '../core/theme';
import { STATE_DOT, ToothState } from '../three/jaw-scene';
import { home } from '../copy/home';
import { Seo } from '../core/seo';

@Component({ selector: 'ds-home', imports: [RouterLink, Jaw, Implant, Braces, Chart, ScheduleDemo, Laptop], changeDetection: ChangeDetectionStrategy.OnPush, templateUrl: './home.html', styleUrl: './home.css' })
export class Home {
  protected readonly site = inject(SiteService);
  protected readonly c = this.site.pick(home);
  protected readonly appUrl = `${APP_URL}/login`;
  protected readonly step = signal(0);
  /** The hero jaw's slow turn, with its own pause control. */
  protected readonly spin = signal(true);
  protected readonly motion = signal(true);
  protected readonly avail = AVAILABLE;
  protected readonly dots = STATE_DOT;
  protected readonly states: ToothState[] = ['caries', 'filling', 'crown', 'implant', 'rootcanal', 'missing'];
  private swipeX = 0;
  private readonly theme = inject(ThemeService);
  /** The laptop section: one screen is on show; the screenshots exist per theme and language. */
  protected readonly screen = signal(0);
  protected readonly current = computed(() => this.c().screens.items[this.screen()]);
  protected readonly shots = computed<LaptopScreenItem[]>(() => this.c().screens.items.map((s) => ({ id: s.id, alt: s.alt, src: this.shot(s.id) })));

  constructor() {
    inject(Seo).set(() => this.c().seo, '');
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    afterNextRender(() => {
      if (!browser) return;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) { this.spin.set(false); this.motion.set(false); }
    });
  }
  protected shot(id: string): string { return `landing/${id}-${this.theme.resolved()}-${this.site.lang()}.jpg`; }
  protected stepScreen(d: number): void { const n = this.c().screens.items.length; this.screen.set((this.screen() + d + n) % n); }
  protected link(path: string): string[] { return path ? ['/', this.site.lang(), path] : ['/', this.site.lang()]; }
  protected hash(to: string): boolean { return to.startsWith('#'); }
  protected go(i: number): void { const n = this.c().reel.steps.length; this.step.set(((i % n) + n) % n); }
  protected swipeStart(e: PointerEvent): void { this.swipeX = e.clientX; }
  protected swipeEnd(e: PointerEvent): void { const dx = e.clientX - this.swipeX; if (Math.abs(dx) > 40) this.go(this.step() + (dx < 0 ? 1 : -1)); }
  protected key(e: KeyboardEvent): void { if (e.key === 'ArrowRight') this.go(this.step() + 1); else if (e.key === 'ArrowLeft') this.go(this.step() - 1); }
}
