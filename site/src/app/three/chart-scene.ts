import type * as T from 'three';
import { DEMO_CHART, load, partGeometry, toothMaterial, type ToothState } from './jaw-scene';

/** The home page chart shows the same invented demo mouth as the hero jaw; the implant tooth is drawn as a crown because the implant parts are not loaded here. */
export const CHART_STATES: Record<number, ToothState> = { ...DEMO_CHART, 36: 'crown' };
/** Cells in chart order, right of the patient on the left: upper 18..11 | 21..28, lower 48..41 | 31..38. */
export const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

/** One shared canvas draws all 32 teeth, each into its own cell with a scissor viewport, so the page holds a single WebGL context. */
export class ChartScene {
  private renderer!: T.WebGLRenderer; private scene!: T.Scene; private camera!: T.PerspectiveCamera;
  private teeth = new Map<number, { spin: T.Group; face: number }>();
  private cells: { fdi: number; el: Element }[] = [];
  private raf = 0; private last = 0; private angle = 0; private spinning = true; private visible = true; private io!: IntersectionObserver; private ro!: ResizeObserver;
  private dist = 60;

  static async create(canvas: HTMLCanvasElement, grid: HTMLElement): Promise<ChartScene> {
    const [three, env, d] = await Promise.all([import('three'), import('three/examples/jsm/environments/RoomEnvironment.js'), load()]);
    const s = new ChartScene(); s.build(three, env.RoomEnvironment, d, canvas, grid); return s;
  }

  private build(T3: typeof T, RoomEnvironment: new () => T.Scene, d: Awaited<ReturnType<typeof load>>, canvas: HTMLCanvasElement, grid: HTMLElement): void {
    this.renderer = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.toneMapping = T3.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.9; this.renderer.setClearColor(0x000000, 0);
    this.scene = new T3.Scene();
    const pm = new T3.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    this.scene.environmentIntensity = 0.9;
    const key = new T3.DirectionalLight(0xffffff, 1.5); key.position.set(60, 90, 120); this.scene.add(key);
    this.camera = new T3.PerspectiveCamera(24, 1, 5, 600);
    const jawU = { up: { value: 1 }, low: { value: 1 } }; let big = 1;
    for (const p of d.parts) {
      if (p.group !== 'tooth' || p.fdi === null) continue;
      const fdi = p.fdi, g = partGeometry(T3, d, p), st = CHART_STATES[fdi], { mat, u, center } = toothMaterial(T3, fdi, g, st, jawU);
      u['uShow'].value = 1; u['uSolid'].value = 1;
      const bb = g.boundingBox as T.Box3, upper = fdi < 30, pos = g.getAttribute('position');
      // Long axis: from the centre of the crown end to the centre of the root end (the scan keeps each tooth tilted as it sits in the jaw), turned to stand upright.
      const h = bb.max.z - bb.min.z, crown = new T3.Vector3(), apex = new T3.Vector3(); let nc = 0, na = 0;
      for (let i = 0; i < pos.count; i++) {
        const dz = (upper ? pos.getZ(i) - bb.min.z : bb.max.z - pos.getZ(i)) / h;
        if (dz < 0.25) { crown.add(new T3.Vector3().fromBufferAttribute(pos, i)); nc++; } else if (dz > 0.75) { apex.add(new T3.Vector3().fromBufferAttribute(pos, i)); na++; }
      }
      const toWorld = (v: T.Vector3) => new T3.Vector3(v.x, v.z, -v.y); // the Z-up scan group below
      const axis = toWorld(apex.divideScalar(na).sub(crown.divideScalar(nc))).normalize();
      const q = new T3.Quaternion().setFromUnitVectors(axis, new T3.Vector3(0, upper ? 1 : -1, 0));
      const mesh = new T3.Mesh(g, mat); mesh.position.copy(center).negate();
      const z = new T3.Group(); z.rotation.x = -Math.PI / 2; z.add(mesh);
      const align = new T3.Group(); align.quaternion.copy(q); align.add(z);
      const spin = new T3.Group(); spin.add(align); spin.visible = false; this.scene.add(spin);
      // buccal side toward the viewer: it points away from the middle of the arch in the scan plane (the same axis the caries spot uses)
      const bv = toWorld(new T3.Vector3(center.x + 64, center.y - 28, 0)).applyQuaternion(q);
      this.teeth.set(fdi, { spin, face: -Math.atan2(bv.x, bv.z) });
      big = Math.max(big, h);
    }
    this.dist = (big * 0.56) / Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.position.set(0, 0, this.dist); this.camera.lookAt(0, 0, 0);
    this.cells = [...grid.querySelectorAll('[data-fdi]')].map((el) => ({ fdi: +(el.getAttribute('data-fdi') as string), el }));
    this.ro = new ResizeObserver(() => this.resize(canvas)); this.ro.observe(canvas); this.resize(canvas);
    this.io = new IntersectionObserver((e) => { this.visible = e[0].isIntersecting; this.kick(); }); this.io.observe(canvas);
  }

  private resize(canvas: HTMLElement): void {
    const r = canvas.getBoundingClientRect(); this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.renderer.setSize(r.width, r.height, false); this.draw();
  }
  setSpinning(on: boolean): void { this.spinning = on; this.kick(); }
  private kick(): void { if (!this.raf && this.visible && this.spinning) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } else if (!this.spinning || !this.visible) this.draw(); }
  private tick = (now: number): void => {
    this.raf = 0; if (!this.visible || !this.spinning) return;
    this.angle += Math.min(0.05, (now - this.last) / 1000) * 0.7; this.last = now; this.draw(); this.raf = requestAnimationFrame(this.tick);
  };
  private draw(): void {
    const c = this.renderer.domElement, box = c.getBoundingClientRect(), r = this.renderer;
    r.setScissorTest(true); r.setClearColor(0x000000, 0); r.clear();
    for (const { fdi, el } of this.cells) {
      const t = this.teeth.get(fdi); if (!t) continue;
      const b = el.getBoundingClientRect(), w = b.width, h = b.height - 24; if (w < 2 || h < 2) continue; // the bottom 24 px of the cell holds its FDI number
      const x = b.left - box.left, y = box.bottom - b.bottom + 24;
      r.setViewport(x, y, w, h); r.setScissor(x, y, w, h);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
      t.spin.rotation.y = t.face + this.angle; t.spin.visible = true; r.render(this.scene, this.camera); t.spin.visible = false;
    }
  }
  dispose(): void { cancelAnimationFrame(this.raf); this.io.disconnect(); this.ro.disconnect(); this.renderer.dispose(); }
}
