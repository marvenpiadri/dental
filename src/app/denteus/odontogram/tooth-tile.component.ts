import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, PLATFORM_ID, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { ToothRecord } from './engine/chart';
import { TOOTH_TEMPLATE, isUpperTooth } from './engine/vendor/anatomy/profiles';
import { markProposed, paintTooth, prepareArt } from './engine/render';
import { DentalStore } from '../services/dental-store.service';
import { ToothSnap } from './tooth-snap.service';
import { LiveTeeth } from './live-teeth.service';
import { ToothArt, artKey, type Template } from './tooth-art.service';

/** One tooth: the real anatomy SVG painted from its record. Draws state; owns none. */
@Component({
  selector: 'den-tooth-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.upper]': 'upper()' },
  template: `
    <button type="button" class="tile" [class.compact]="compact()" [class.selected]="selected()" [class.planned]="planned()" [attr.aria-pressed]="selected()" [attr.aria-label]="label()" (click)="click($event)">
      @if (upper() && !hideNumber()) { <span class="no">{{ shown() }}</span> }
      <span class="art" #art [style.transform]="transform()" [hidden]="live()"></span>
      @if (live()) { <span class="real live" #liveEl [class.skeleton]="!ready()" aria-hidden="true"></span> }
      @if (!upper() && !hideNumber()) { <span class="no">{{ shown() }}</span> }
    </button>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .tile { all: unset; box-sizing: border-box; display: grid; justify-items: center; gap: 2px; width: 100%; padding: 4px 2px; border-radius: 0; cursor: pointer; border: 1px solid transparent; }
    .tile:hover { background: var(--app-hover); }
    .tile.planned { border-color: #3b82f6; border-style: dashed; background: color-mix(in srgb, #3b82f6 8%, transparent); }
    .tile.selected { border-color: var(--app-accent); box-shadow: inset 0 0 0 1px var(--app-accent); background: var(--app-hover); }
    .tile:focus-visible { outline: 2px solid var(--app-text); outline-offset: 1px; }
    .art { display: block; width: 100%; max-width: 64px; aspect-ratio: 39 / 72; }
    .live { border-radius: 0; }
    .real { width: 100%; max-width: 64px; aspect-ratio: 180 / 330; object-fit: contain; display: block; }
    .wait { min-height: 0; width: 100%; max-width: 64px; aspect-ratio: 180 / 330; display: block; border-radius: 0; }
    .tile.compact .wait { max-width: 34px; aspect-ratio: 1; }
    .art :is(svg) { width: 100%; height: 100%; display: block; }
    .tile.compact .art { max-width: 34px; aspect-ratio: 1; }
    .tile.compact .real { max-width: 34px; aspect-ratio: 1; }
    .no { font-size: 11px; font-weight: 600; color: var(--app-muted); }
    :host-context(.dark) .art { filter: brightness(0.92); }
  `,
})
export class ToothTileComponent implements OnDestroy {
  readonly no = input.required<number>();
  /** Number as shown to the user (numbering system); defaults to the FDI number. */
  readonly display = input<string | null>(null);
  /** Plan view: this tooth differs from what is already in the mouth. */
  protected readonly planned = computed(() => { const f = this.findings(); const k = (r: unknown) => JSON.stringify(r, (_k, v) => (v instanceof Set ? [...v].sort() : v instanceof Map ? [...v] : v)); return !!f && k(f) !== k(this.state()); });
  protected readonly shown = computed(() => this.display() ?? String(this.no()));
  readonly state = input.required<ToothRecord>();
  /** When drawing the plan: the findings, so proposed work can be told apart from existing work. */
  readonly findings = input<ToothRecord | null>(null);
  readonly selected = input(false);
  /** The chart draws the number itself (read-only layout), so the tile leaves it out. */
  readonly hideNumber = input(false);
  /** Small square drawing for the top-view row. */
  readonly compact = input(false);
  /** Top-down drawing for premolars and molars (front teeth keep the front drawing). */
  readonly occlusal = input(false);
  /** Areas picked in the 3D view for this tooth: shown lit on the picture. */
  readonly marked = input<readonly string[]>([]);
  readonly showBase = input(true);
  readonly showHealthyPulp = input(true);
  readonly label = input('');
  readonly pick = output<MouseEvent>();
  /** A click on the top-view picture, resolved to one of the five surfaces of the tooth. */
  readonly surface = output<string>();

  protected click(e: MouseEvent): void {
    const img = (e.target as HTMLElement).closest('.real') as HTMLElement | null;
    if (!this.compact() || !img) { this.pick.emit(e); return; }
    const r = img.getBoundingClientRect();
    void this.snap.surfaceAt(this.no(), this.state(), false, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height).then((id) => (id && id !== 'cervical' && !id.startsWith('root') && id !== 'apical' ? this.surface.emit(id) : this.pick.emit(e)));
  }

  private readonly art = inject(ToothArt);
  private readonly snap = inject(ToothSnap);
  private readonly store = inject(DentalStore);
  /** The library tooth as a picture, when the 3D view setting is on (front-view tiles only; the top-view row keeps the drawing). */
  private readonly liveTeeth = inject(LiveTeeth);
  /** The tooth is a live 3D model drawn into this tile's viewport while the 3D setting is on. */
  protected readonly live = computed(() => this.browser && this.store.view3d());
  protected readonly ready = computed(() => this.liveTeeth.drawn().has(this.liveTeeth.key(this.no(), this.compact() ? 'top' : 'front')));
  private readonly liveEl = viewChild<ElementRef<HTMLElement>>('liveEl');
  private liveKey: [number, 'front' | 'top', HTMLElement] | null = null;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('art');
  private svg: SVGElement | null = null;
  private keyOfSvg: string | null = null;

  protected readonly meta = computed(() => TOOTH_TEMPLATE.get(this.no()) ?? { tpl: 11 as Template, rot: 0, mirror: false });
  protected readonly drawnOcclusal = computed(() => this.occlusal() && artKey(this.meta().tpl as Template, true).endsWith('_occl'));
  protected readonly upper = computed(() => isUpperTooth(this.no()));
  protected readonly transform = computed(() => {
    const m = this.meta();
    const sy = m.rot === 180 && !this.drawnOcclusal() ? -1 : 1; // seen from above, the lower arch is not turned upside down
    return `scale(${sy * (m.mirror ? -1 : 1)}, ${sy})`;
  });

  constructor() {
    this.art.load();
    effect(() => {
      if (!this.browser) return;
      const el = this.liveEl()?.nativeElement;
      if (this.store.view3d() && el) {
        const mk = this.marked(), no = this.no(), st = this.state(), pulp = this.showHealthyPulp() && !this.compact(), kind = this.compact() ? 'top' : 'front';
        if (this.liveKey && (this.liveKey[0] !== no || this.liveKey[1] !== kind)) this.liveTeeth.remove(...this.liveKey);
        this.liveKey = [no, kind, el];
        this.liveTeeth.set(no, kind, el, st, pulp, mk);
        return;
      }
      if (this.liveKey) { this.liveTeeth.remove(...this.liveKey); this.liveKey = null; }
      if (!this.store.view3d()) this.paint();
    });
  }

  ngOnDestroy(): void { if (this.liveKey) this.liveTeeth.remove(...this.liveKey); }

  private paint(): void {
    const key = artKey(this.meta().tpl as Template, this.occlusal());
    const text = this.art.texts()[key];
    const state = this.state(), findings = this.findings();
    const opts = { showBase: this.showBase(), showHealthyPulp: this.showHealthyPulp() };
    if (!text) return;
    const host = this.host().nativeElement;
    if (!this.svg || this.keyOfSvg !== key) {
      this.svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement as unknown as SVGElement;
      prepareArt(this.svg);
      this.keyOfSvg = key;
      host.replaceChildren(this.svg);
    }
    const ids = paintTooth(this.svg, this.no(), state, opts);
    if (findings) {
      const clone = this.svg.cloneNode(true) as SVGElement;
      markProposed(this.svg, ids, paintTooth(clone, this.no(), findings, opts));
    }
  }
}
