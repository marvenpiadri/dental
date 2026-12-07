import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, PLATFORM_ID, afterNextRender, effect, inject, input, signal, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { MacbookScene } from '../three/macbook-scene';

export interface Chapter { id: string; src: string; alt: string; h: string; p: string }

/** One laptop, three screens: pick a chapter and the screen on the laptop changes. three.js and the model load only in the browser, near the viewport. */
@Component({
  selector: 'ds-macbook',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol class="chapters" [attr.aria-label]="label()">
      @for (it of items(); track it.id; let i = $index) {
        <li [class.on]="sel() === i"><button type="button" [attr.aria-pressed]="sel() === i" (click)="pick(i)"><span class="ch-h">{{ it.h }}</span></button>
          <p class="ch-p" [attr.aria-hidden]="sel() !== i">{{ it.p }}</p></li>
      }
    </ol>
    <div class="stage" [class.ready]="ready()">
      <canvas #c role="img" [attr.aria-label]="items()[sel()].alt"></canvas>
      @if (failed()) { <img class="still" [src]="items()[sel()].src" [alt]="items()[sel()].alt" width="2000" height="1250" /> }
      @if (ready()) { <p class="drag" aria-hidden="true">{{ hint() }}</p> }
    </div>
    <p class="sr" aria-live="polite">{{ items()[sel()].h }}</p>`,
  styles: `:host { display: grid; grid-template-columns: minmax(280px, 4fr) 8fr; gap: clamp(24px, 4vw, 72px); align-items: center; margin-top: clamp(40px, 7vh, 80px); }
    .chapters { list-style: none; margin: 0; padding: 0; } .chapters li { border-top: 1px solid var(--rule); } .chapters li:last-child { border-bottom: 1px solid var(--rule); }
    .chapters li.on { border-top-color: var(--ink); } .chapters li.on + li { border-top-color: var(--ink); } .chapters li.on:last-child { border-bottom-color: var(--ink); }
    button { display: block; width: 100%; text-align: start; background: none; border: 0; color: var(--mute); font: 330 clamp(1.5rem, 2.4vw, 2.3rem)/1.1 var(--display); letter-spacing: -.035em; padding: 22px 0; cursor: pointer; transition: color .2s; }
    button:hover, li.on button { color: var(--ink); } button:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
    .ch-p { display: grid; grid-template-rows: 0fr; margin: 0; color: var(--mute); max-width: 40ch; overflow: hidden; transition: grid-template-rows .4s cubic-bezier(.16, 1, .3, 1), padding .4s; font-size: 1rem; }
    .ch-p { display: block; max-height: 0; opacity: 0; transition: max-height .45s cubic-bezier(.16, 1, .3, 1), opacity .3s, padding .45s; } li.on .ch-p { max-height: 14em; opacity: 1; padding-bottom: 24px; }
    .stage { position: relative; height: clamp(380px, 46vw, 620px); touch-action: pan-y; cursor: grab; } .stage:active { cursor: grabbing; }
    canvas { width: 100%; height: 100%; display: block; opacity: 0; transition: opacity .5s; } .ready canvas { opacity: 1; }
    .still { position: absolute; inset: 8% 4%; width: 92%; height: auto; border-radius: 6px; border: 1px solid var(--rule); }
    .drag { position: absolute; inset: auto 0 0; text-align: center; font-size: 13px; color: var(--mute); margin: 0; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    @media (max-width: 900px) { :host { grid-template-columns: 1fr; } .stage { order: -1; height: clamp(300px, 58vw, 460px); } }
    @media (prefers-reduced-motion: reduce) { .ch-p, canvas, button { transition: none; } }`,
})
export class Macbook {
  readonly label = input('');
  readonly hint = input('');
  readonly items = input.required<Chapter[]>();
  protected readonly sel = signal(0);
  protected readonly ready = signal(false);
  protected readonly failed = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('c');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private scene: MacbookScene | null = null;

  constructor() {
    const browser = isPlatformBrowser(inject(PLATFORM_ID)), destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (!browser) return;
      let gone = false;
      const start = async () => {
        try {
          const { MacbookScene } = await import('../three/macbook-scene');
          const s = await MacbookScene.create(this.canvas().nativeElement, this.items().map((i) => i.src));
          if (gone) { s.dispose(); return; }
          this.scene = s; s.show(this.sel()); this.ready.set(true); s.unfold();
        } catch { this.failed.set(true); }
      };
      const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); void start(); } }, { rootMargin: '500px' });
      io.observe(this.host.nativeElement);
      destroy.onDestroy(() => { gone = true; io.disconnect(); this.scene?.dispose(); });
    });
    effect(() => { const i = this.sel(); this.scene?.show(i); });
  }
  protected pick(i: number): void { this.sel.set(i); }
}
