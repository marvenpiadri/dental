import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type { ToothRecord } from './engine/chart';
import { ToothSnap } from './tooth-snap.service';
import { loadLib, makeToothScene, type LibData, type Three } from './tooth-scene';

type Kind = 'front' | 'top';
interface Entry { no: number; kind: Kind; el: HTMLElement; state: ToothRecord; pulp: boolean; marked: readonly string[] }
type Scene = ReturnType<typeof makeToothScene>;

/**
 * Live 3D teeth for the chart. One WebGL canvas lies over the chart; every tooth position owns a small viewport on it and is drawn from its own
 * scene (the same scene, scans and painting as the 3D workspace), so each tooth is a real model that is redrawn from its record, not a stored picture.
 * Tiles stay ordinary buttons underneath: the canvas ignores the pointer.
 * A tooth is redrawn when its record, its marked surfaces or the layout change; only the tooth under the pointer is redrawn every frame, turning slowly about its long axis.
 */
@Injectable({ providedIn: 'root' })
export class LiveTeeth {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly snap = inject(ToothSnap);
  private readonly entries = new Map<string, Entry>();
  private readonly dirty = new Set<string>();
  private readonly scenes = new Map<number, Scene>();
  private host: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: Promise<{ T: Three; data: LibData; gl: import('three').WebGLRenderer }> | null = null;
  private frame = 0;
  /** Where each tooth was last drawn (canvas pixels, bottom-up). The canvas is shared and never cleared as a whole, so a tooth that moves, changes size or goes away has its old area cleared. */
  private readonly placed = new Map<string, { x: number; y: number; w: number; h: number }>();
  private readonly stale: { x: number; y: number; w: number; h: number }[] = [];
  private drawing = false;
  private need = false;
  private w = 0;
  private h = 0;
  private readonly watch = this.browser && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.all()) : null;
  /** Keys ("no:kind") that have been drawn at least once, so a tile can drop its loading skeleton. */
  readonly drawn = signal<ReadonlySet<string>>(new Set());
  readonly key = (no: number, kind: Kind) => `${no}:${kind}`;
  /** A tooth can be on screen in two places at once (the chart and the periodontal tab), so entries are owned by their element, not by the tooth. */
  private readonly ids = new WeakMap<HTMLElement, number>();
  private idSeq = 0;
  private ekey(no: number, kind: Kind, el: HTMLElement): string { let i = this.ids.get(el); if (i === undefined) this.ids.set(el, i = ++this.idSeq); return `${no}:${kind}:${i}`; }
  /** Marks every place a tooth is drawn. */
  private markTooth(no: number, kind: Kind): void { for (const [k, e] of this.entries) if (e.no === no && e.kind === kind) this.dirty.add(k); this.schedule(); }

  /** Turn angle per tooth (radians) while it is hovered, and the tooth easing back to rest after the pointer leaves. */
  private readonly spin = new Map<number, number>();
  private hovered: number | null = null;
  private spinFrame = 0;
  private last = 0;
  private readonly still = this.browser && typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

  /** The tooth under the pointer turns about its long axis; letting go brings it back to the front. */
  hover(no: number | null): void {
    if (!this.browser || this.still?.matches) return;
    this.hovered = no;
    if (no !== null && !this.spin.has(no)) this.spin.set(no, 0);
    if (!this.spinFrame) { this.last = performance.now(); this.spinFrame = requestAnimationFrame((t) => this.tick(t)); }
  }
  private tick(t: number): void {
    const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t; this.spinFrame = 0;
    const TAU = Math.PI * 2;
    for (const [no, a] of [...this.spin]) {
      let n: number;
      if (no === this.hovered) n = a + dt * 1.6;
      else { const rest = Math.round(a / TAU) * TAU; n = a + (rest - a) * Math.min(1, dt * 8); if (Math.abs(rest - n) < 0.01) { this.spin.delete(no); this.markTooth(no, 'front'); continue; } }
      this.spin.set(no, n); this.markTooth(no, 'front');
    }
    if (this.spin.size) this.spinFrame = requestAnimationFrame((x) => this.tick(x));
  }

  /** The element the canvas lies over (position: relative). */
  attach(host: HTMLElement | null): void {
    if (!this.browser) return;
    if (this.host === host) return;
    this.canvas?.remove(); this.host = host; this.w = this.h = 0;
    if (host) { this.watch?.observe(host); this.all(); }
  }
  detach(host: HTMLElement): void { if (this.host === host) { this.watch?.unobserve(host); this.attach(null); } }

  set(no: number, kind: Kind, el: HTMLElement, state: ToothRecord, pulp: boolean, marked: readonly string[]): void {
    if (!this.browser) return;
    const k = this.ekey(no, kind, el);
    if (!this.entries.has(k)) this.watch?.observe(el);
    this.entries.set(k, { no, kind, el, state, pulp, marked });
    this.mark(k);
  }
  remove(no: number, kind: Kind, el: HTMLElement): void {
    const k = this.ekey(no, kind, el), e = this.entries.get(k);
    if (!e) return;
    this.watch?.unobserve(e.el); this.entries.delete(k); this.dirty.delete(k);
    const was = this.placed.get(k); if (was) { this.stale.push(was); this.placed.delete(k); this.schedule(); }
    const base = this.key(no, kind);
    if (![...this.entries.values()].some((x) => x.no === no && x.kind === kind)) this.drawn.update((s) => { const n = new Set(s); n.delete(base); return n; });
    this.all();
  }

  private all(): void { for (const k of this.entries.keys()) this.dirty.add(k); this.schedule(); }
  private mark(k: string): void { this.dirty.add(k); this.schedule(); }
  private schedule(): void { if (!this.frame && (this.dirty.size || this.stale.length)) this.frame = requestAnimationFrame(() => { this.frame = 0; void this.flush(); }); }

  private start() {
    return (this.ctx ??= (async () => {
      const [T, data] = await Promise.all([import('three') as Promise<Three>, loadLib()]);
      const canvas = document.createElement('canvas');
      Object.assign(canvas.style, { position: 'absolute', left: '0', top: '0', pointerEvents: 'none' }); canvas.setAttribute('aria-hidden', 'true'); this.canvas = canvas;
      const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
      gl.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2)); gl.setClearColor(0x000000, 0); gl.setScissorTest(true);
      return { T, data, gl };
    })());
  }

  private scene(no: number, T: Three, data: LibData, gl: import('three').WebGLRenderer): Scene {
    let s = this.scenes.get(no);
    if (!s) {
      // The scene draws through this stand-in: a draw it starts itself (scans arriving later) only marks the tooth for a redraw into its own viewport.
      const proxy = { render: () => { if (this.drawing) this.need = true; else { this.markTooth(no, 'front'); this.markTooth(no, 'top'); } } } as unknown as import('three').WebGLRenderer;
      s = makeToothScene(T, data, proxy); this.scenes.set(no, s); void gl;
    }
    return s;
  }

  private async flush(): Promise<void> {
    const host = this.host; if (!host || !(this.dirty.size || this.stale.length)) return;
    let c: Awaited<ReturnType<LiveTeeth['start']>>;
    try { c = await this.start(); } catch { return; }
    if (this.host !== host) return;
    const canvas = c.gl.domElement;
    if (canvas.parentElement !== host) host.appendChild(canvas);
    const box = canvas.getBoundingClientRect();
    let need_w = 0, need_h = 0;
    for (const e of this.entries.values()) { const r = e.el.getBoundingClientRect(); need_w = Math.max(need_w, r.right - box.left); need_h = Math.max(need_h, r.bottom - box.top); }
    const W = Math.ceil(need_w) + 2, H = Math.ceil(need_h) + 2;
    if (W !== this.w || H !== this.h) { this.w = W; this.h = H; c.gl.setSize(W, H, false); canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; for (const k of this.entries.keys()) this.dirty.add(k); }
    for (const a of this.stale.splice(0)) this.wipe(c.gl, a);
    const done: string[] = [];
    for (const k of [...this.dirty]) {
      this.dirty.delete(k);
      const e = this.entries.get(k); if (!e) continue;
      const r = e.el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) { const was = this.placed.get(k); if (was) { this.wipe(c.gl, was, k); this.placed.delete(k); } continue; } // hidden or collapsed: its old picture must not stay
      const x = r.left - box.left, y = H - (r.bottom - box.top), w = r.width, h = r.height;
      const was = this.placed.get(k); if (was && (was.x !== x || was.y !== y || was.w !== w || was.h !== h)) this.wipe(c.gl, was, k);
      this.placed.set(k, { x, y, w, h });
      const s = this.scene(e.no, c.T, c.data, c.gl);
      this.drawing = true; this.need = false;
      try {
        s.camera.aspect = w / h;
        s.setTop(e.kind === 'top');
        if (e.kind === 'front') s.camera.updateProjectionMatrix();
        s.apply(e.state, e.no, e.pulp);
        if (e.kind === 'front') s.group.rotation.y += this.spin.get(e.no) ?? 0;
        if (e.kind === 'top') s.frameTop(e.no);
        s.setHighlight(null, e.marked);
      } finally { this.drawing = false; }
      c.gl.setViewport(x, y, w, h); c.gl.setScissor(x, y, w, h); c.gl.clear();
      c.gl.render(s.scene, s.camera);
      if (e.kind === 'front') this.noteNeck(e.no, s);
      done.push(k);
    }
    if (done.length) this.drawn.update((set) => { const n = new Set(set); for (const k of done) { const e = this.entries.get(k); if (e) n.add(this.key(e.no, e.kind)); } return n; });
    this.schedule();
  }

  /** Clears an old area, and queues any other tooth that overlaps it for a redraw. */
  private wipe(gl: import('three').WebGLRenderer, a: { x: number; y: number; w: number; h: number }, own?: string): void {
    gl.setScissor(a.x, a.y, a.w, a.h); gl.clear();
    for (const [k, p] of this.placed) if (k !== own && p.x < a.x + a.w && a.x < p.x + p.w && p.y < a.y + a.h && a.y < p.y + p.h) this.dirty.add(k);
  }

  /** Same neck position the picture renderer reported, so drawings placed on the tooth stay aligned. */
  private noteNeck(no: number, s: Scene): void {
    const i = s.info(), sc = 4 / (i.ymax - i.ymin), mid = (i.ymin + i.ymax) / 2, per = sc / 6.054, frac = 0.5 + (no < 30 ? -1 : 1) * mid * per;
    const old = this.snap.cej()[no];
    if (!old || Math.abs(old.frac - frac) > 1e-3) this.snap.cej.update((m) => ({ ...m, [no]: { frac, per } }));
  }
}
