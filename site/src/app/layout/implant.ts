import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, PLATFORM_ID, afterNextRender, effect, inject, input, signal, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MatSliderModule } from '@angular/material/slider';
import type { ImplantScene } from '../three/implant-scene';

/** A single-tooth implant you can pull apart and turn. three.js and the 2 MB model load only in the browser, when it is near the screen. */
@Component({
  selector: 'ds-implant',
  imports: [MatSliderModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './implant.html',
  styleUrl: './implant.css',
})
export class Implant {
  readonly label = input('');
  readonly together = input('Together');
  readonly apart = input('Apart');
  readonly hint = input('');
  readonly allLabel = input('All parts');
  readonly parts = input.required<{ h: string; p: string }[]>();
  protected readonly amount = signal(0);
  protected readonly sel = signal(-1);
  protected readonly failed = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private scene: ImplantScene | null = null;
  private touched = false;

  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID)), destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (!browser) return;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; let gone = false;
      const start = async () => {
        try {
          const { ImplantScene } = await import('../three/implant-scene');
          const s = await ImplantScene.create(this.canvas().nativeElement);
          if (gone) { s.dispose(); return; }
          this.scene = s; s.setExplode(this.amount() / 100); s.select(this.sel());
          if (reduced) { this.amount.set(100); s.setExplode(1); } else this.open();
        } catch { this.failed.set(true); }
      };
      const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); void start(); } }, { rootMargin: '600px' });
      io.observe(this.host.nativeElement);
      destroy.onDestroy(() => { gone = true; io.disconnect(); this.scene?.dispose(); });
    });
    effect(() => { const i = this.sel(); this.scene?.select(i); }); // read the signal first: with no scene yet the call is skipped and the effect would never track it
  }
  /** The parts come apart once when the model first appears; after that the slider belongs to the visitor. */
  private open(): void { const t0 = performance.now(); const step = (now: number) => { if (this.touched) return; const k = Math.min(1, (now - t0) / 2600), e = k * k * (3 - 2 * k); this.amount.set(Math.round(e * 100)); this.scene?.setExplode(e); if (k < 1) requestAnimationFrame(step); }; setTimeout(() => requestAnimationFrame(step), 700); }
  protected onAmount(v: number): void { if (v === this.amount()) return; this.touched = true; this.amount.set(v); this.scene?.setExplode(v / 100); }
  protected pick(i: number): void { this.sel.set(i); }
}
