import type * as T from 'three';

/** What can be isolated in the demo, in the order the copy names them. */
export const BRACE_PARTS = ['bracket', 'wire', 'tube'] as const;
/** An invented crowded mouth, applied to the site's own jaw: per tooth, shift along the arch toward the midline (dx), out toward the lip (dz), toward the gums (dy), spin about the tooth's long axis (rot) and lean (tip), mm and degrees. Not a patient. */
const CROWD: Record<number, { dx?: number; dz?: number; dy?: number; rot?: number; tip?: number }> = {
  16: { rot: 12, dx: -1 }, 15: { rot: 28, dz: -1.5 }, 14: { dz: 1.6, rot: -10 }, 13: { dz: 3.4, dy: -2.6, tip: -14, dx: 1 }, 12: { dz: -2.8, rot: 38, tip: 8 }, 11: { dz: 0.8, rot: -22, dy: 0.8 },
  46: { rot: 12, dx: -1 }, 45: { rot: 25, dz: -1.4 }, 44: { dz: 1.4, rot: -12 }, 43: { dz: 3, dy: -2.4, tip: -12 }, 42: { dz: -2.6, rot: 34 }, 41: { dz: 0.8, rot: -20 },
  31: { dz: -1.2, rot: 18 }, 32: { dz: -2.2, rot: -30 }, 33: { dz: 2.8, dy: -2, tip: 13, dx: 1 }, 34: { dz: -1.2, rot: 22 }, 35: { dz: 1.2, rot: -16 }, 36: { rot: -10, dx: -1 },
  21: { dz: -1.4, rot: 16, dy: -0.4 }, 22: { dz: -2.4, rot: -34, tip: -6 }, 23: { dz: 3.1, dy: -2.2, tip: 15, dx: 1 }, 24: { dz: -1.2, rot: 24 }, 25: { dz: 1.4, rot: -18 }, 26: { rot: -10, dx: -1 },
};
const ARCHES = [{ order: [16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26], bone: 'tf-bone-maxilla' }, { order: [46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36], bone: 'tf-bone-mandible' }];
interface JawPart { id: string; group: string; fdi: number | null; n: number; tris: number; big: boolean; lo: number[]; hi: number[]; pos: number; nor: number; idx: number }
interface Rec { fdi: number; vertexCount: number; indexCount: number; pos: number; nrm: number; idx: number; slot: number[]; neck: number[]; c: number[]; R: number[][]; mesial: number }
const DEG = Math.PI / 180;

/** The site's own jaws (the ones in the hero) with a Dentaurum bracket on every tooth from 16 to 26 and from 46 to 36 and a silver archwire through their slots, moving between crowded and aligned. */
export class BracesScene {
  private renderer!: T.WebGLRenderer; private scene!: T.Scene; private camera!: T.PerspectiveCamera; private spin!: T.Group;
  private teeth: { rec: Rec; node: T.Group; slot: T.Vector3; corr: T.Vector3; arch: number }[] = [];
  private wires: T.Mesh[] = []; private rootMats: T.MeshPhysicalMaterial[] = []; private mats!: Record<'tooth' | 'bone' | 'bracket' | 'tube' | 'wire', T.MeshPhysicalMaterial>; private T3!: typeof T;
  private t = 0; private az = 0; private vel = 0; private dragging = false; private lastX = 0; private el = 0.1; private dist = 150;
  private raf = 0; private running = false; private visible = true; private cleanup: (() => void)[] = [];

  static async create(canvas: HTMLCanvasElement): Promise<BracesScene> {
    const get = (u: string) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r; });
    const [three, env, jm, jb, bm, bb] = await Promise.all([import('three'), import('three/examples/jsm/environments/RoomEnvironment.js'),
      get('models/jaw.json').then((r) => r.json()), get('models/jaw.bin').then((r) => r.arrayBuffer()), get('models/braces.json').then((r) => r.json()), get('models/braces.bin').then((r) => r.arrayBuffer())]);
    const s = new BracesScene(); s.build(three, env.RoomEnvironment, jm.parts as JawPart[], jb, bm.teeth as Rec[], bb, canvas); return s;
  }

  private build(T3: typeof T, RoomEnvironment: new () => T.Scene, jaw: JawPart[], jb: ArrayBuffer, recs: Rec[], bb: ArrayBuffer, canvas: HTMLCanvasElement): void {
    this.T3 = T3;
    this.renderer = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.renderer.toneMapping = T3.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 0.95;
    this.scene = new T3.Scene(); const pm = new T3.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    const key = new T3.DirectionalLight(0xffffff, 1.1); key.position.set(30, 60, 90); this.scene.add(key);
    this.camera = new T3.PerspectiveCamera(24, 1, 5, 2000);
    const steel = { color: 0xb9c0c7, metalness: 1, roughness: 0.3 };
    this.mats = {
      tooth: new T3.MeshPhysicalMaterial({ color: 0xf1ede4, roughness: 0.34, clearcoat: 0.5 }),
      bone: new T3.MeshPhysicalMaterial({ color: 0xd9a0a8, roughness: 0.6, transparent: true, opacity: 0.12, depthWrite: false, side: T3.DoubleSide }),
      bracket: new T3.MeshPhysicalMaterial(steel), tube: new T3.MeshPhysicalMaterial(steel),
      wire: new T3.MeshPhysicalMaterial({ color: 0xe3e7ea, metalness: 1, roughness: 0.16 }),
    };
    // The jaw's parts are stored as int16 positions inside their bounds and int8 normals (see tools/site-jaw.py).
    const jawGeo = (p: JawPart) => {
      const q = new Int16Array(jb, p.pos, p.n * 3), nq = new Int8Array(jb, p.nor, p.n * 4), pos = new Float32Array(p.n * 3), nor = new Float32Array(p.n * 3);
      for (let i = 0; i < p.n; i++) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p.lo[k] + ((q[i * 3 + k] + 32767) / 65534) * (p.hi[k] - p.lo[k]); nor[i * 3 + k] = nq[i * 4 + k] / 127; }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.BufferAttribute(nor, 3));
      g.setIndex(new T3.BufferAttribute(new Uint16Array(jb, p.idx, p.tris * 3), 1)); return g;
    };
    const byId = new Map(jaw.map((p) => [p.id, p]));
    const root = new T3.Group(); this.spin = new T3.Group(); this.spin.add(root); this.scene.add(this.spin);

    // The scan is Z-up with the front toward -y (the hero jaw turns it the same way): up = +z, front = -y.
    const V = (a: number[]) => new T3.Vector3(...(a as [number, number, number])), U = new T3.Vector3(0, 0, 1), front = new T3.Vector3(0, -1, 0);
    const Rg = new T3.Vector3().crossVectors(U, front), center = new T3.Vector3();
    for (const r of recs) center.add(V(r.c)); center.divideScalar(recs.length);
    root.matrixAutoUpdate = false; root.matrix.makeBasis(Rg, U, front).transpose().multiply(new T3.Matrix4().makeTranslation(-center.x, -center.y, -center.z)); root.matrixWorldNeedsUpdate = true;

    for (const a of ARCHES) { const bone = byId.get(a.bone); if (bone) root.add(new T3.Mesh(jawGeo(bone), this.mats.bone)); }
    const bgeo = (r: Rec) => { const g = new T3.BufferGeometry();
      g.setAttribute('position', new T3.BufferAttribute(new Float32Array(bb, r.pos, r.vertexCount * 3), 3)); g.setAttribute('normal', new T3.BufferAttribute(new Float32Array(bb, r.nrm, r.vertexCount * 3), 3));
      g.setIndex(new T3.BufferAttribute(new Uint16Array(bb, r.idx, r.indexCount), 1)); return g; };
    ARCHES.forEach((a, ai) => {
      for (const f of a.order) {
        const r = recs.find((x) => x.fdi === f)!, tp = byId.get(`tf-tooth-${f}`)!;
        const node = new T3.Group(); node.matrixAutoUpdate = false;
        node.add(new T3.Mesh(jawGeo(tp), this.rootFade(r)), new T3.Mesh(bgeo(r), f % 10 >= 6 ? this.mats.tube : this.mats.bracket)); root.add(node);
        this.teeth.push({ rec: r, node, slot: V(r.slot), corr: new T3.Vector3(), arch: ai });
      }
      // The aligned state also levels the brackets: each slot is moved along "up" to the smoothed height of its neighbours, so the wire runs as one smooth curve.
      const mine = this.teeth.filter((t) => t.arch === ai), h = mine.map((t) => t.slot.dot(U)), sm = h.slice();
      for (let k = 0; k < 4; k++) for (let i = 1; i < sm.length - 1; i++) sm[i] = (sm[i - 1] + 2 * sm[i] + sm[i + 1]) / 4;
      mine.forEach((t, i) => t.corr.copy(U).multiplyScalar(Math.max(-1.6, Math.min(1.6, sm[i] - h[i]))));
      const w = new T3.Mesh(new T3.BufferGeometry(), this.mats.wire); w.frustumCulled = false; root.add(w); this.wires.push(w);
    });
    this.setAmount(0);

    const host = canvas.parentElement ?? canvas;
    const ro = new ResizeObserver(() => this.resize()); ro.observe(host); this.cleanup.push(() => ro.disconnect());
    const io = new IntersectionObserver((e) => { this.visible = e[0].isIntersecting; this.kick(); }); io.observe(canvas); this.cleanup.push(() => io.disconnect());
    const down_ = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button, input, label, mat-slider')) return; this.dragging = true; this.lastX = e.clientX; this.vel = 0; host.setPointerCapture?.(e.pointerId); this.kick(); };
    const move = (e: PointerEvent) => { if (!this.dragging) return; const dx = e.clientX - this.lastX; this.lastX = e.clientX; this.az -= dx * 0.006; this.vel = -dx * 0.006; this.kick(); };
    const up = () => { this.dragging = false; };
    host.addEventListener('pointerdown', down_); host.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    this.cleanup.push(() => { host.removeEventListener('pointerdown', down_); host.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); });
    this.resize();
  }

  /** The tooth's own material: opaque down to the neck, then fading out along the root, so the crowns read and the roots stay a quiet hint of the real jaw. */
  private rootFade(r: Rec): T.MeshPhysicalMaterial {
    const T3 = this.T3, m = this.mats.tooth.clone(), neck = new T3.Vector3(...(r.neck as [number, number, number])), axis = new T3.Vector3(...(r.R[1] as [number, number, number])).negate();
    m.transparent = true; m.customProgramCacheKey = () => `root-${r.fdi}`;
    m.onBeforeCompile = (sh) => {
      sh.uniforms['uNeck'] = { value: neck }; sh.uniforms['uAxis'] = { value: axis };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uNeck; uniform vec3 uAxis; varying float vRoot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoot = dot(position - uNeck, uAxis);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRoot;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= mix(1.0, 0.1, smoothstep(0.3, 3.0, vRoot));');
    };
    this.rootMats.push(m); return m;
  }

  /** 0 = crowded, 1 = aligned. */
  setAmount(v: number): void {
    const T3 = this.T3; this.t = Math.min(1, Math.max(0, v)); const k = 1 - this.t, w = k * k * (3 - 2 * k), e = 1 - w;
    const slotW: T.Vector3[] = [], A = new T3.Matrix4(), Rm = new T3.Matrix4(), D = new T3.Matrix4(), q = new T3.Quaternion();
    for (const th of this.teeth) {
      const { rec } = th, c = CROWD[rec.fdi] ?? {}, cc = new T3.Vector3(...(rec.c as [number, number, number]));
      Rm.set(...(rec.R[0] as [number, number, number]), 0, ...(rec.R[1] as [number, number, number]), 0, ...(rec.R[2] as [number, number, number]), 0, 0, 0, 0, 1); // world -> tooth frame
      q.setFromAxisAngle(new T3.Vector3(0, 1, 0), (c.rot ?? 0) * DEG * w).multiply(new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0, 0, 1), (c.tip ?? 0) * DEG * w));
      D.compose(new T3.Vector3((c.dx ?? 0) * rec.mesial * w, -(c.dy ?? 0) * w, (c.dz ?? 0) * w), q, new T3.Vector3(1, 1, 1));
      // tooth-frame move D, about the tooth's own centre, then the levelling shift
      A.makeTranslation(th.corr.x * e, th.corr.y * e, th.corr.z * e).multiply(new T3.Matrix4().makeTranslation(cc.x, cc.y, cc.z)).multiply(Rm.clone().transpose()).multiply(D).multiply(Rm).multiply(new T3.Matrix4().makeTranslation(-cc.x, -cc.y, -cc.z));
      th.node.matrix.copy(A); th.node.matrixWorldNeedsUpdate = true; slotW.push(th.slot.clone().applyMatrix4(A));
    }
    // Each arch's wire runs through its slots, with a short tail behind the last molars.
    this.wires.forEach((wm, ai) => {
      const sl = slotW.filter((_, i) => this.teeth[i].arch === ai), n = sl.length;
      const path = [sl[0].clone().add(sl[0].clone().sub(sl[1]).normalize().multiplyScalar(8)), ...sl, sl[n - 1].clone().add(sl[n - 1].clone().sub(sl[n - 2]).normalize().multiplyScalar(8))];
      wm.geometry.dispose(); wm.geometry = new T3.TubeGeometry(new T3.CatmullRomCurve3(path, false, 'centripetal'), 240, 0.27, 10, false);
    });
    this.kick();
  }

  /** Isolate one kind of part (index into BRACE_PARTS) or show everything with -1. */
  select(i: number): void {
    const want = [['bracket'], ['wire'], ['tube']] as const, m = this.mats;
    for (const rm of this.rootMats) { rm.opacity = i >= 0 && i !== 3 ? 0.12 : 1; }
    for (const k of ['bone', 'bracket', 'tube', 'wire'] as const) { const dim = i >= 0 && !(want[i] as readonly string[]).includes(k); m[k].transparent = dim || k === 'bone'; m[k].opacity = dim ? 0.12 : k === 'bone' ? 0.12 : 1; m[k].depthWrite = !dim && k !== 'bone'; m[k].needsUpdate = true; }
    this.kick();
  }

  private resize(): void {
    const el = this.renderer.domElement.parentElement ?? this.renderer.domElement, w = el.clientWidth || 1, h = el.clientHeight || 1;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const t = Math.tan((24 / 2) * DEG); this.dist = Math.max(52 / t * 1.02, 48 / (t * (w / h))) * (w < 1000 ? 1.18 : 1); this.kick();
  }
  private kick(): void { if (!this.running) { this.running = true; this.raf = requestAnimationFrame(this.frame); } }
  private frame = (): void => {
    this.running = false; if (!this.visible || document.hidden) return;
    if (!this.dragging) { this.az += this.vel; this.vel *= 0.92; }
    const r = this.dist, a = this.az, e = this.el;
    this.camera.position.set(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r); this.camera.lookAt(0, 0, 0);
    this.renderer.render(this.scene, this.camera);
    if (this.dragging || Math.abs(this.vel) > 1e-4) this.kick();
  };

  dispose(): void {
    cancelAnimationFrame(this.raf); this.running = false; this.cleanup.forEach((f) => f());
    this.scene.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose?.(); });
    for (const m of [...Object.values(this.mats), ...this.rootMats]) m.dispose(); this.renderer.dispose();
  }
}
