import type * as T from 'three';

/** What can be isolated in the demo, in the order the copy names them. */
export const BRACE_PARTS = ['bracket', 'wire', 'tube'] as const;
const FDI = [16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26];
/** An invented crowded mouth: per tooth, shift along the arch (dx), out toward the lip (dz), toward the gums (dy), spin about the tooth's long axis (rot) and lean (tip), mm and degrees. Not a patient. */
const CROWD: Record<number, { dx?: number; dz?: number; dy?: number; rot?: number; tip?: number }> = {
  16: { rot: 12, dx: -1 }, 15: { rot: 28, dz: -1.5 }, 14: { dz: 1.6, rot: -10 }, 13: { dz: 3.4, dy: -2.6, tip: -14, dx: 1 }, 12: { dz: -2.8, rot: 38, tip: 8 }, 11: { dz: 0.8, rot: -22, dy: 0.8 },
  21: { dz: -1.4, rot: 16, dy: -0.4 }, 22: { dz: -2.4, rot: -34, tip: -6 }, 23: { dz: 3.1, dy: -2.2, tip: 15, dx: -1 }, 24: { dz: -1.2, rot: 24 }, 25: { dz: 1.4, rot: -18 }, 26: { rot: -10, dx: 1 },
};
interface Part { id: string; fdi: number; kind: 'crown' | 'bracket'; vertexCount: number; indexCount: number; pos: number; nrm: number; idx: number; bounds: number[][]; slot?: number[]; mesial?: number }
const DEG = Math.PI / 180;

/** The upper arch (16 to 26) with a bracket on every tooth and a silver archwire through their slots, moving between crowded and aligned. */
export class BracesScene {
  private renderer!: T.WebGLRenderer; private scene!: T.Scene; private camera!: T.PerspectiveCamera; private spin!: T.Group;
  private teeth: { fdi: number; node: T.Group; crown: T.Mesh; bracket: T.Mesh; base: T.Vector3; q: T.Quaternion; slot: T.Vector3; tan: T.Vector3; nrm: T.Vector3 }[] = [];
  private wire!: T.Mesh; private mats!: Record<'crown' | 'bracket' | 'tube' | 'wire' | 'gum', T.MeshPhysicalMaterial>; private T3!: typeof T;
  private t = 0; private sel = -1; private az = 0; private vel = 0; private dragging = false; private lastX = 0; private el = 0.28; private dist = 150;
  private raf = 0; private running = false; private visible = true; private cleanup: (() => void)[] = [];

  static async create(canvas: HTMLCanvasElement): Promise<BracesScene> {
    const [three, env, meta, buf] = await Promise.all([import('three'), import('three/examples/jsm/environments/RoomEnvironment.js'),
      fetch('models/braces.json').then((r) => { if (!r.ok) throw new Error('braces.json'); return r.json(); }), fetch('models/braces.bin').then((r) => { if (!r.ok) throw new Error('braces.bin'); return r.arrayBuffer(); })]);
    const s = new BracesScene(); s.build(three, env.RoomEnvironment, meta.parts as Part[], buf, canvas); return s;
  }

  private build(T3: typeof T, RoomEnvironment: new () => T.Scene, parts: Part[], buf: ArrayBuffer, canvas: HTMLCanvasElement): void {
    this.T3 = T3;
    this.renderer = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.renderer.toneMapping = T3.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.95;
    this.scene = new T3.Scene(); const pm = new T3.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    const key = new T3.DirectionalLight(0xffffff, 1.2); key.position.set(30, 60, 90); this.scene.add(key);
    this.camera = new T3.PerspectiveCamera(24, 1, 5, 2000);
    this.mats = {
      crown: new T3.MeshPhysicalMaterial({ color: 0xf1ede4, metalness: 0, roughness: 0.34, clearcoat: 0.5 }),
      bracket: new T3.MeshPhysicalMaterial({ color: 0xb9c0c7, metalness: 1, roughness: 0.3 }),
      tube: new T3.MeshPhysicalMaterial({ color: 0xb9c0c7, metalness: 1, roughness: 0.3 }),
      wire: new T3.MeshPhysicalMaterial({ color: 0xe3e7ea, metalness: 1, roughness: 0.16 }),
      gum: new T3.MeshPhysicalMaterial({ color: 0xc9707e, roughness: 0.62, side: T3.DoubleSide }),
    };
    const geo = (p: Part) => { const g = new T3.BufferGeometry();
      g.setAttribute('position', new T3.BufferAttribute(new Float32Array(buf, p.pos, p.vertexCount * 3), 3)); g.setAttribute('normal', new T3.BufferAttribute(new Float32Array(buf, p.nrm, p.vertexCount * 3), 3));
      g.setIndex(new T3.BufferAttribute(new Uint16Array(buf, p.idx, p.indexCount), 1)); return g; };

    // Arch: a flattened ellipse through the tooth centres; teeth sit side by side along it, lip side outward. Right-side teeth on +x so the tooth frames (x = up cross lip) keep their mesial sides toward the midline.
    const W = 29, D = 38, N = 2.4, curve = (x: number) => D * (1 - Math.min(1, Math.abs(x / W)) ** N) ** (1 / N);
    const pts: { x: number; z: number; s: number }[] = []; let sArc = 0, px = 0, pz = curve(0);
    for (let i = 0; i <= 2400; i++) { const x = (i / 2400) * W, z = curve(x); sArc += Math.hypot(x - px, z - pz); px = x; pz = z; pts.push({ x, z, s: sArc }); }
    const at = (s: number) => { let k = 1; while (k < pts.length - 1 && pts[k].s < s) k++; const a = pts[k - 1], b = pts[k], f = (s - a.s) / Math.max(b.s - a.s, 1e-6); return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, dx: b.x - a.x, dz: b.z - a.z }; };
    const Y = new T3.Vector3(0, 1, 0), root = new T3.Group(); this.spin = new T3.Group(); this.spin.add(root); this.scene.add(this.spin);
    const half = (f: number) => { const c = parts.find((p) => p.id === `crown-${f}`)!; return (c.bounds[1][0] - c.bounds[0][0]) * 0.46; };
    const place = (list: number[], side: 1 | -1) => { let s = 0; for (const f of list) {
      s += half(f); const a = at(s), tan = new T3.Vector3(side * a.dx, 0, a.dz).normalize(), nrm = new T3.Vector3(side * a.dz, 0, -a.dx).normalize(); // outward: away from the arch's inside
      if (nrm.z < 0) nrm.negate(); nrm.x = Math.abs(nrm.x) * side;
      const xAx = new T3.Vector3().crossVectors(Y, nrm).normalize(), q = new T3.Quaternion().setFromRotationMatrix(new T3.Matrix4().makeBasis(xAx, Y, nrm));
      const crownP = parts.find((p) => p.id === `crown-${f}`)!, bkP = parts.find((p) => p.id === `bk-${f}`)!;
      const node = new T3.Group(), crown = new T3.Mesh(geo(crownP), this.mats.crown), bracket = new T3.Mesh(geo(bkP), f % 10 >= 6 ? this.mats.tube : this.mats.bracket);
      node.add(crown, bracket); root.add(node);
      this.teeth.push({ fdi: f, node, crown, bracket, base: new T3.Vector3(side * a.x, 0, a.z), q, slot: new T3.Vector3(...(bkP.slot as [number, number, number])), tan: xAx, nrm });
      s += half(f); } };
    place([11, 12, 13, 14, 15, 16], 1); place([21, 22, 23, 24, 25, 26], -1);
    this.teeth.sort((a, b) => FDI.indexOf(a.fdi) - FDI.indexOf(b.fdi));

    // Gum: a rounded ridge swept along the arch, so the crowns come out of something.
    const prof: [number, number][] = [[-6.5, -4.5], [-6.5, -0.6], [-5.6, 0.3], [4.2, 0.5], [5.2, -0.6], [5.2, -4.5]];
    const gp: number[] = [], gi: number[] = [], rows = 120, xs = Array.from({ length: rows + 1 }, (_, i) => -W - 3 + ((2 * (W + 3)) * i) / rows);
    const arch = (x: number) => { const ax = Math.min(Math.abs(x), W - 0.001), z = curve(ax), e = 0.01, z2 = curve(Math.min(ax + e, W - 0.0005)), tx = e, tz = z2 - z, l = Math.hypot(tx, tz); return { z, nx: (Math.sign(x) || 1) * tz / l * -1, nz: tx / l }; };
    for (const x of xs) { const a = arch(x); const sg = Math.sign(x) || 1; for (const [n, y] of prof) { gp.push(x + (sg * Math.abs(a.nx)) * n, y, a.z + Math.abs(a.nz) * n); } }
    for (let i = 0; i < rows; i++) for (let j = 0; j < prof.length - 1; j++) { const a = i * prof.length + j, b = a + prof.length; gi.push(a, b, a + 1, b, b + 1, a + 1); }
    const gg = new T3.BufferGeometry(); gg.setAttribute('position', new T3.Float32BufferAttribute(gp, 3)); gg.setIndex(gi); gg.computeVertexNormals();
    root.add(new T3.Mesh(gg, this.mats.gum));

    this.wire = new T3.Mesh(new T3.BufferGeometry(), this.mats.wire); this.wire.frustumCulled = false; root.add(this.wire);
    root.position.set(0, -6, -D * 0.5);
    this.setAmount(0);

    const ro = new ResizeObserver(() => this.resize()); ro.observe(canvas.parentElement ?? canvas); this.cleanup.push(() => ro.disconnect());
    const io = new IntersectionObserver((e) => { this.visible = e[0].isIntersecting; this.kick(); }); io.observe(canvas); this.cleanup.push(() => io.disconnect());
    const host = canvas.parentElement ?? canvas;
    const down = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button, input, label, mat-slider')) return; this.dragging = true; this.lastX = e.clientX; this.vel = 0; host.setPointerCapture?.(e.pointerId); this.kick(); };
    const move = (e: PointerEvent) => { if (!this.dragging) return; const dx = e.clientX - this.lastX; this.lastX = e.clientX; this.az = Math.max(-1.1, Math.min(1.1, this.az + dx * 0.006)); this.vel = 0; this.kick(); };
    const up = () => { this.dragging = false; };
    host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    this.cleanup.push(() => { host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); });
    this.resize();
  }

  /** 0 = crowded, 1 = aligned. */
  setAmount(v: number): void {
    const T3 = this.T3; this.t = Math.min(1, Math.max(0, v)); const k = 1 - this.t, e = k * k * (3 - 2 * k) * 1; // ease on the way in, so the slider feels the same at both ends
    const qa = new T3.Quaternion(), qb = new T3.Quaternion(), slotW: T.Vector3[] = [];
    for (const th of this.teeth) {
      const c = CROWD[th.fdi] ?? {}; const f = k > 0 ? e : 0;
      th.node.position.copy(th.base).addScaledVector(th.tan, (c.dx ?? 0) * f).addScaledVector(th.nrm, (c.dz ?? 0) * f); th.node.position.y += -(c.dy ?? 0) * f;
      qa.setFromAxisAngle(new T3.Vector3(0, 1, 0), (c.rot ?? 0) * DEG * f); qb.setFromAxisAngle(new T3.Vector3(0, 0, 1), (c.tip ?? 0) * DEG * f);
      th.node.quaternion.copy(th.q).multiply(qa).multiply(qb); th.node.updateMatrixWorld(true);
      slotW.push(th.slot.clone().applyMatrix4(th.node.matrix)); // the wire lives in the same parent as the teeth
    }
    // The wire runs through every slot, plus a short tail behind each last molar.
    // Posterior tails continue the arch past the last molars.
    const path = [slotW[0], ...slotW, slotW[slotW.length - 1]]; path[0] = slotW[0].clone().add(slotW[0].clone().sub(slotW[1]).setY(0).normalize().multiplyScalar(6));
    path[path.length - 1] = slotW[slotW.length - 1].clone().add(slotW[slotW.length - 1].clone().sub(slotW[slotW.length - 2]).setY(0).normalize().multiplyScalar(6));
    this.wire.geometry.dispose(); this.wire.geometry = new T3.TubeGeometry(new T3.CatmullRomCurve3(path, false, 'centripetal'), 220, 0.27, 10, false);
    this.kick();
  }

  /** Isolate one kind of part (index into BRACE_PARTS) or show everything with -1. */
  select(i: number): void {
    this.sel = i;
    const want = [['bracket'], ['wire'], ['tube']] as const, m = this.mats;
    for (const k of ['crown', 'gum', 'bracket', 'tube', 'wire'] as const) { const dim = i >= 0 && !(want[i] as readonly string[]).includes(k); m[k].transparent = dim; m[k].opacity = dim ? 0.14 : 1; m[k].depthWrite = !dim; m[k].needsUpdate = true; }
    this.kick();
  }

  private resize(): void {
    const el = this.renderer.domElement.parentElement ?? this.renderer.domElement, w = el.clientWidth || 1, h = el.clientHeight || 1;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const t = Math.tan((24 / 2) * DEG); this.dist = Math.max(36 / t * 1.02, 44 / (t * (w / h))) * (w < 1000 ? 1.18 : 1); this.kick();
  }
  private kick(): void { if (!this.running) { this.running = true; this.raf = requestAnimationFrame(this.frame); } }
  private frame = (): void => {
    if (!this.visible || document.hidden) { this.running = false; return; }
    const r = this.dist, a = this.az, e = this.el;
    this.camera.position.set(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r + 4, Math.cos(a) * Math.cos(e) * r); this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
    this.running = false;
  };

  dispose(): void {
    cancelAnimationFrame(this.raf); this.running = false; this.cleanup.forEach((f) => f());
    this.scene.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose?.(); });
    for (const m of Object.values(this.mats)) m.dispose(); this.renderer.dispose();
  }
}
