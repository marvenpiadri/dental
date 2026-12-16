import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, PLATFORM_ID, afterNextRender, effect, inject, input, signal, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { ChartScene } from '../three/chart-scene';
import { CHART_STATES, LOWER, UPPER } from '../three/chart-scene';
import { STATE_DOT, type ToothState } from '../three/jaw-scene';

/** A full 32-tooth odontogram in the app's grid style, every tooth a live 3D model turning about its own axis. three.js and the model load only in the browser, near the screen. */
@Component({
  selector: 'ds-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chart.html',
  styleUrl: './chart.css',
})
export class Chart {
  readonly label = input('');
  readonly keyLabel = input('');
  readonly pause = input('Pause');
  readonly play = input('Turn');
  readonly names = input.required<Record<ToothState, string>>();
  protected readonly rows = [UPPER, LOWER];
  protected readonly dots = STATE_DOT;
  protected readonly order: ToothState[] = ['caries', 'filling', 'crown', 'rootcanal', 'missing'];
  protected readonly spin = signal(true);
  protected readonly failed = signal(false);
  protected state = (n: number): ToothState | undefined => CHART_STATES[n];
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly board = viewChild.required<ElementRef<HTMLElement>>('board');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private scene: ChartScene | null = null;

  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID)), destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (!browser) return;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.spin.set(false);
      let gone = false;
      const start = async () => {
        try {
          const { ChartScene } = await import('../three/chart-scene');
          const s = await ChartScene.create(this.canvas().nativeElement, this.board().nativeElement);
          if (gone) { s.dispose(); return; }
          this.scene = s; s.setSpinning(this.spin());
        } catch { this.failed.set(true); }
      };
      const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); void start(); } }, { rootMargin: '600px' });
      io.observe(this.host.nativeElement);
      destroy.onDestroy(() => { gone = true; io.disconnect(); this.scene?.dispose(); });
    });
    effect(() => { const on = this.spin(); this.scene?.setSpinning(on); });
  }
}
