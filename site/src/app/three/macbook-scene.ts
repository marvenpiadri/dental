import type * as T from 'three';

const DEG = Math.PI / 180;
const SCREEN_ASPECT = 1.55; // the panel in the model; screenshots are 1.6, so they are cropped a little at the sides

/** A MacBook Pro whose lid opens once and whose screen shows one app screenshot at a time, crossfading between them. */
export class MacbookScene {
  private renderer!: T.WebGLRenderer; private scene!: T.Scene; private camera!: T.PerspectiveCamera; private spin!: T.Group; private lid!: T.Group;
  private screen!: T.ShaderMaterial; private tex: T.Texture[] = []; private cur = 0; private mix = 1;
  private open = 0; private az = -0.35; private el = 0.12; private dist = 80; private dragging = false; private lastX = 0;
  private raf = 0; private running = false; private visible = true; private cleanup: (() => void)[] = []; private reduced = false;
  private anim: { from: number; to: number; t0: number; ms: number; set: (v: number) => void; done?: () => void }[] = [];

  static async create(canvas: HTMLCanvasElement, shots: string[]): Promise<MacbookScene> {
    const [three, env, gl, mo] = await Promise.all([import('three'), import('three/examples/jsm/environments/RoomEnvironment.js'), import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
    const loader = new gl.GLTFLoader(); loader.setMeshoptDecoder(mo.MeshoptDecoder);
    const [gltf, tex] = await Promise.all([loader.loadAsync('models/macbook.glb'), Promise.all(shots.map((s) => new three.TextureLoader().loadAsync(s)))]);
    const s = new MacbookScene(); s.build(three, env.RoomEnvironment, gltf.scene, tex, canvas); return s;
  }

  private build(T3: typeof T, RoomEnvironment: new () => T.Scene, model: T.Group, tex: T.Texture[], canvas: HTMLCanvasElement): void {
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.renderer.toneMapping = T3.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.0;
    this.scene = new T3.Scene(); const pm = new T3.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    const key = new T3.DirectionalLight(0xffffff, 0.9); key.position.set(-20, 40, 50); this.scene.add(key);
    this.camera = new T3.PerspectiveCamera(24, 1, 5, 800);
    this.spin = new T3.Group(); this.scene.add(this.spin);

    // The display is the one material with an emissive map. Its picture is replaced by ours, laid out from the panel's own corners so it always fills it.
    model.updateMatrixWorld(true);
    let panel: T.Mesh | null = null; const lidParts: T.Object3D[] = [];
    model.traverse((o) => {
      const m = o as T.Mesh; if (!m.isMesh) return;
      const mat = m.material as T.MeshStandardMaterial; if (mat.emissiveMap) panel = m;
      m.geometry.computeBoundingBox(); const box = m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld);
      if (box.max.y > 5) lidParts.push(m); // everything that stands up out of the base is the lid
    });
    if (!panel) throw new Error('no display in the model');
    const pm_ = panel as T.Mesh, g = pm_.geometry, p = g.getAttribute('position'), v = new T3.Vector3();
    const wp: T.Vector3[] = []; for (let i = 0; i < p.count; i++) wp.push(v.fromBufferAttribute(p, i).applyMatrix4(pm_.matrixWorld).clone());
    const nrm = new T3.Vector3(); { const a = wp[0], b = wp[1], c = wp[2]; nrm.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize(); if (nrm.z < 0) nrm.negate(); }
    const upAx = new T3.Vector3(1, 0, 0).cross(nrm).normalize(); if (upAx.y < 0) upAx.negate();
    const xs = wp.map((q) => q.x), ss = wp.map((q) => q.dot(upAx)), x0 = Math.min(...xs), x1 = Math.max(...xs), s0 = Math.min(...ss), s1 = Math.max(...ss);
    const uv = new Float32Array(p.count * 2); wp.forEach((q, i) => { uv[i * 2] = (q.x - x0) / (x1 - x0); uv[i * 2 + 1] = (q.dot(upAx) - s0) / (s1 - s0); });
    g.setAttribute('uv', new T3.BufferAttribute(uv, 2));
    this.tex = tex; const maxA = this.renderer.capabilities.getMaxAnisotropy();
    for (const t of tex) { t.colorSpace = T3.SRGBColorSpace; t.anisotropy = maxA; t.generateMipmaps = true; t.minFilter = T3.LinearMipmapLinearFilter; t.needsUpdate = true; }
    const crop = SCREEN_ASPECT / ((tex[0].image as HTMLImageElement).width / (tex[0].image as HTMLImageElement).height);
    this.screen = new T3.ShaderMaterial({
      uniforms: { a: { value: tex[0] }, b: { value: tex[0] }, m: { value: 1 }, crop: { value: Math.min(1, crop) }, lit: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D a; uniform sampler2D b; uniform float m; uniform float crop; uniform float lit; varying vec2 vUv; void main(){ vec2 q = vec2(0.5 + (vUv.x - 0.5) * crop, vUv.y); gl_FragColor = vec4(mix(texture2D(a, q).rgb, texture2D(b, q).rgb, m) * lit, 1.0);\n#include <colorspace_fragment>\n}',
      toneMapped: false,
    });
    pm_.material = this.screen;

    // The lid hangs from its hinge so it can fold shut: pivot at the back edge of the base, where the lid's lowest point is.
    this.lid = new T3.Group(); const box = new T3.Box3(); for (const o of lidParts) box.union(new T3.Box3().setFromObject(o));
    const hinge = new T3.Vector3(0, box.min.y + 0.1, box.min.z + 0.2); this.lid.position.copy(hinge);
    model.add(this.lid); this.lid.updateMatrixWorld(true);
    for (const o of lidParts) { o.parent?.updateMatrixWorld(true); this.lid.attach(o); }
    const whole = new T3.Box3().setFromObject(model), c = whole.getCenter(new T3.Vector3());
    model.position.sub(new T3.Vector3(c.x, whole.min.y + (whole.max.y - whole.min.y) * 0.5, c.z)); // centre the laptop on the origin
    this.spin.add(model); this.model = model;
    // Soft contact shadow, drawn as a blurred ellipse on the floor under the base.
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const cx = cv.getContext('2d')!, gr = cx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0.38)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
    const sh = new T3.Mesh(new T3.PlaneGeometry(50, 36), new T3.MeshBasicMaterial({ map: new T3.CanvasTexture(cv), transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = -(whole.max.y - whole.min.y) * 0.5 + 0.02; this.spin.add(sh);

    this.setOpen(this.reduced ? 1 : 0);
    const host = canvas.parentElement ?? canvas;
    const ro = new ResizeObserver(() => this.resize()); ro.observe(host); this.cleanup.push(() => ro.disconnect());
    const io = new IntersectionObserver((e) => { this.visible = e[0].isIntersecting; this.kick(); }); io.observe(canvas); this.cleanup.push(() => io.disconnect());
    const down = (e: PointerEvent) => { this.dragging = true; this.lastX = e.clientX; host.setPointerCapture?.(e.pointerId); };
    const move = (e: PointerEvent) => { if (!this.dragging) return; this.az = Math.max(-0.9, Math.min(0.9, this.az + (e.clientX - this.lastX) * 0.006)); this.lastX = e.clientX; this.kick(); };
    const up = () => { this.dragging = false; };
    host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    this.cleanup.push(() => { host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); });
    this.resize();
  }
  private model!: T.Group;

  private tween(from: number, to: number, ms: number, set: (v: number) => void, done?: () => void): void {
    if (this.reduced || ms <= 0) { set(to); done?.(); this.kick(); return; }
    this.anim.push({ from, to, t0: performance.now(), ms, set, done }); this.kick();
  }
  /** 0 = shut, 1 = open as modelled. */
  private setOpen(v: number): void { this.open = v; this.lid.rotation.x = 111 * DEG * (1 - v); this.screen.uniforms['lit'].value = Math.min(1, Math.max(0, (v - 0.55) / 0.35)); this.kick(); }
  /** The lid swings open once, then the screen lights up. */
  unfold(): void { this.tween(this.open, 1, 1500, (v) => this.setOpen(v)); }
  /** Show screenshot i; the old one fades out underneath. */
  show(i: number): void {
    if (i === this.cur || !this.tex[i]) return;
    const u = this.screen.uniforms; u['a'].value = this.tex[this.cur]; u['b'].value = this.tex[i]; this.cur = i; this.mix = 0; u['m'].value = 0;
    this.tween(0, 1, 520, (v) => { this.mix = v; u['m'].value = v * v * (3 - 2 * v); });
  }

  private resize(): void {
    const el = this.renderer.domElement.parentElement ?? this.renderer.domElement, w = el.clientWidth || 1, h = el.clientHeight || 1;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const t = Math.tan(12 * DEG); this.dist = Math.max(52 / (2 * t * (w / h)), 31 / (2 * t)); this.kick();
  }
  private kick(): void { if (!this.running) { this.running = true; this.raf = requestAnimationFrame(this.frame); } }
  private frame = (now: number): void => {
    this.running = false; if (!this.visible || document.hidden) return;
    for (const a of this.anim.slice()) { const k = Math.min(1, (now - a.t0) / a.ms), e = a.ms === 1500 ? k * k * (3 - 2 * k) : k; a.set(a.from + (a.to - a.from) * e); if (k >= 1) { this.anim.splice(this.anim.indexOf(a), 1); a.done?.(); } }
    this.camera.position.set(Math.sin(this.az) * Math.cos(this.el) * this.dist, Math.sin(this.el) * this.dist + 2, Math.cos(this.az) * Math.cos(this.el) * this.dist); this.camera.lookAt(0, 1, 0);
    this.renderer.render(this.scene, this.camera);
    if (this.anim.length) this.kick();
  };
  dispose(): void {
    cancelAnimationFrame(this.raf); this.cleanup.forEach((f) => f());
    this.scene.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose?.(); });
    for (const t of this.tex) t.dispose(); this.screen.dispose(); this.renderer.dispose();
  }
}
