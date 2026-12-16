import type * as T from 'three';
import { DEMO_CHART, load, partGeometry, toothMaterial, type Part, type ToothState } from './jaw-scene';

/** The home page chart shows the same invented demo mouth as the hero jaw; the implant tooth is drawn as a crown because the implant parts are not loaded here. */
export const CHART_STATES: Record<number, ToothState> = { ...DEMO_CHART, 36: 'crown' };
/** Cells in chart order, right of the patient on the left: upper 18..11 | 21..28, lower 48..41 | 31..38. */
export const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

/** One shared canvas draws all 32 teeth, each into its own cell with a scissor viewport, so the page holds a single WebGL context. */
export class ChartScene {
  private renderer!: T.WebGLRenderer; private scene!: T.Scene; private camera!: T.PerspectiveCamera; private topCam!: T.PerspectiveCamera;
  private teeth = new Map<number, { spin: T.Group; face: number }>();
  private cells: { fdi: number; el: Element }[] = [];
  private raf = 0; private last = 0; private angle = 0; private spinning = true; private visible = true; private io!: IntersectionObserver; private ro!: ResizeObserver;
  private dist = 60; private topDist = 40; private big = 1;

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
    this.camera = new T3.PerspectiveCamera(24, 1, 5, 600); this.topCam = new T3.PerspectiveCamera(24, 1, 5, 600);
    const jawU = { up: { value: 1 }, low: { value: 1 } }; let big = 1;
    const pulpOf = new Map<number, Part>(); for (const p of d.parts) if (p.group === 'pulp' && p.fdi !== null) pulpOf.set(p.fdi, p);
    for (const p of d.parts) {
      if (p.group !== 'tooth' || p.fdi === null) continue;
      const fdi = p.fdi, g = partGeometry(T3, d, p), st = CHART_STATES[fdi], { mat, u, center } = toothMaterial(T3, fdi, g, st === 'rootcanal' ? undefined : st, jawU);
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
      // like the app's chart: the enamel is translucent so the pulp chamber and the root canals show through; a crown stays nearly solid
      mat.transparent = true; mat.depthWrite = false; mat.opacity = st === 'crown' ? 0.95 : 0.8; mesh.renderOrder = 2;
      const z = new T3.Group(); z.rotation.x = -Math.PI / 2; z.add(mesh);
      const pp = pulpOf.get(fdi);
      if (pp && st !== 'missing') { const pm = new T3.Mesh(partGeometry(T3, d, pp), new T3.MeshStandardMaterial({ color: st === 'rootcanal' ? 0x2a2a30 : 0xb0524c, roughness: 0.55 })); pm.position.copy(mesh.position); z.add(pm); }
      const align = new T3.Group(); align.quaternion.copy(q); align.add(z);
      const spin = new T3.Group(); spin.add(align); spin.visible = false; this.scene.add(spin);
      // buccal side toward the viewer: it points away from the middle of the arch in the scan plane (the same axis the caries spot uses)
      const bv = toWorld(new T3.Vector3(center.x + 64, center.y - 28, 0)).applyQuaternion(q);
      this.teeth.set(fdi, { spin, face: -Math.atan2(bv.x, bv.z) });
      big = Math.max(big, h);
    }
    this.big = big;
    this.dist = (big * 0.5) / Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.position.set(0, 0, this.dist); this.camera.lookAt(0, 0, 0);
    this.topDist = this.dist * 0.62; // the occlusal view is of the crown only, so it can come closer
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
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    /** Draw one tooth into its slot. The camera backs off just enough that a narrow slot never clips the tooth, and leaves a little air around it. */
    const view = (x: number, y: number, w: number, h: number, cam: T.PerspectiveCamera, base: number, span: number, up: number) => {
      const aspect = w / h, back = Math.max(base * 1.1, span / (2 * half * aspect));
      r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); cam.aspect = aspect; cam.updateProjectionMatrix();
      if (up === 0) cam.position.set(0, 0, back); else cam.position.set(0, up * back, 0);
      cam.lookAt(0, 0, 0); r.render(this.scene, cam);
    };
    const NUMBER = 36, GAP = 8; // px: the FDI number at the outer edge, and the air between the views
    for (const { fdi, el } of this.cells) {
      const t = this.teeth.get(fdi); if (!t) continue;
      const b = el.getBoundingClientRect(); if (b.width < 2 || b.height < 2) continue;
      const upper = fdi < 30, x = b.left - box.left, top = b.top - box.top, w = b.width, H = b.height;
      // Same layout as the app's chart: the FDI number at the outer edge, the tooth in the middle, the occlusal view toward the midline.
      const room = H - NUMBER - GAP * 3, topH = room * 0.27, toothH = room - topH;
      const toothY = upper ? top + NUMBER : top + GAP + topH + GAP, topY = upper ? top + H - GAP - topH : top + GAP;
      const flip = (y: number, h: number) => box.height - y - h;
      t.spin.rotation.y = t.face + this.angle; t.spin.visible = true;
      view(x, flip(toothY, toothH), w, toothH, this.camera, this.dist, this.big * 0.62, 0);
      this.topCam.up.set(0, 0, upper ? 1 : -1);
      view(x, flip(topY, topH), w, topH, this.topCam, this.topDist, this.big * 0.62, upper ? -1 : 1);
      t.spin.visible = false;
    }
  }
  dispose(): void { cancelAnimationFrame(this.raf); this.io.disconnect(); this.ro.disconnect(); this.renderer.dispose(); }
}
