import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, PLATFORM_ID, afterNextRender, effect, inject, input, signal, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { ChartScene } from '../three/chart-scene';
import { CHART_STATES, LOWER, UPPER } from '../three/chart-scene';
import { STATE_DOT, type ToothState } from '../three/jaw-scene';

/** A full 32-tooth odontogram in the app's grid style, every tooth a live 3D model turning about its own axis. three.js and the model load only in the browser, near the screen. */
@Component({
  selector: 'ds-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="bar"><button type="button" class="btn" [attr.aria-pressed]="!spin()" (click)="spin.set(!spin())">{{ spin() ? pause() : play() }}</button></div>
    <div class="board" #board role="img" [attr.aria-label]="label()">
      <canvas #c aria-hidden="true"></canvas>
      @for (row of rows; track $index) {
        <div class="row" aria-hidden="true">
          @for (n of row; track n) { <div class="cell" [attr.data-fdi]="n" [class.gap]="n === 21 || n === 31" [class.low]="n > 30"><span class="no">{{ n }}@if (state(n); as s) { <i class="dot" [style.background]="dots[s]" [title]="names()[s]"></i> }</span></div> }
        </div>
      }
    </div>
    <ul class="key" aria-label="{{ keyLabel() }}">@for (s of order; track s) { <li><i [style.background]="dots[s]"></i>{{ names()[s] }}</li> }</ul>
    @if (failed()) { <p class="mfail">{{ label() }}</p> }`,
  styles: `:host { display: block; }
    .bar { display: flex; justify-content: flex-end; margin-bottom: 12px; }
    .board { position: relative; border: 1px solid var(--rule); background: var(--bg); }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    .row { display: grid; grid-template-columns: repeat(16, 1fr); } .row + .row { border-top: 1px solid var(--ink); }
    .cell { position: relative; aspect-ratio: 4 / 9; border-right: 1px solid var(--rule); } .cell:last-child { border-right: 0; } .cell.gap { border-left: 1px solid var(--ink); }
    .no { position: absolute; inset-inline: 0; top: 8px; display: flex; justify-content: center; align-items: center; gap: 6px; font: 500 13px/1 var(--mono); color: var(--mute); } .low .no { top: auto; bottom: 8px; }
    .dot { width: 8px; height: 8px; border: 1px solid rgb(0 0 0 / .35); }
    .key { list-style: none; margin: 16px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 22px; font-size: 14px; color: var(--mute); } .key i { display: inline-block; width: 10px; height: 10px; margin-right: 8px; border: 1px solid rgb(0 0 0 / .35); }`,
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
