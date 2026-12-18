/**
 * three.js scene for the 3D / angio coronary view. Loaded on demand by Coronary3D, so three.js stays out of the
 * rest of the site's bundle.
 *
 * The camera sits on the detector side of the C-arm looking at the isocentre, with "up" along the image-up axis,
 * so the picture matches the cath lab convention (patient's left on the image right at AP).
 */
import {
  AmbientLight,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import {
  AORTA_PATH,
  AORTA_RADIUS,
  ISOCENTRE,
  PULMONARY_PATH,
  PULMONARY_RADIUS,
  buildSegments,
  cArmBasis,
  downstream,
  heartRadius,
  surface,
  type V3,
} from "@/lib/coronary-3d";
import type { Dominance, SegId, Severity } from "@/lib/syntax-score";

export type Look = "3d" | "angio";

export interface Mark {
  severity: Severity;
  /** Number of segments the lesion covers: long lesions narrow over a longer stretch */
  span: number;
}

export interface Model {
  dominance: Dominance;
  marks: Partial<Record<SegId, Mark>>;
  diffuse: SegId[];
  active: SegId[];
}

const v3 = (p: V3) => new Vector3(p[0], p[1], p[2]);
const CAMERA_DISTANCE = 365;
/** The camera orbits a point a little above the heart centre, so the aortic root stays in frame */
const TARGET: V3 = [ISOCENTRE[0] - 3, ISOCENTRE[1] + 12, ISOCENTRE[2] - 3];
/** Side branches get their number near the tip, main segments at the middle */
const LABEL_AT: Partial<Record<SegId, number>> = { "9a": 0.85, "10a": 0.85, "12a": 0.8, "12b": 0.8, "14a": 0.85, "14b": 0.85, "16a": 0.85, "16b": 0.85, "16c": 0.85, "4": 0.6, "15": 0.75 };

export function severityHex(s: Severity) {
  if (s === 100) return 0xf8fafc;
  if (s >= 90) return 0xdc2626;
  if (s >= 70) return 0xea580c;
  if (s >= 50) return 0xf59e0b;
  return 0xfcd34d;
}

/** A tube whose radius can change along its length (for tapering and stenoses) */
function variableTube(curve: CatmullRomCurve3, radius: (u: number) => number, tubular = 64, radial = 12) {
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const P = new Vector3(), n = new Vector3();
  for (let i = 0; i <= tubular; i++) {
    const u = i / tubular;
    curve.getPointAt(u, P);
    const N = frames.normals[i], B = frames.binormals[i], r = Math.max(radius(u), 0);
    for (let j = 0; j <= radial; j++) {
      const v = (j / radial) * Math.PI * 2, s = Math.sin(v), c = -Math.cos(v);
      n.set(c * N.x + s * B.x, c * N.y + s * B.y, c * N.z + s * B.z).normalize();
      nor.push(n.x, n.y, n.z);
      pos.push(P.x + r * n.x, P.y + r * n.y, P.z + r * n.z);
    }
  }
  for (let i = 1; i <= tubular; i++)
    for (let j = 1; j <= radial; j++) {
      const a = (radial + 1) * (i - 1) + (j - 1), b = (radial + 1) * i + (j - 1), c = (radial + 1) * i + j, d = (radial + 1) * (i - 1) + j;
      idx.push(a, b, d, b, c, d);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/** The heart surface as a mesh, closed at the base */
function heartGeometry() {
  const T = 72, F = 72, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= T; i++)
    for (let j = 0; j <= F; j++) {
      const p = surface(i / T, (j / F) * 360);
      pos.push(...p);
    }
  for (let i = 0; i < T; i++)
    for (let j = 0; j < F; j++) {
      const a = i * (F + 1) + j, b = a + F + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  // base cap
  const centre = pos.length / 3;
  pos.push(...surface(0, 0, -heartRadius(0)));
  for (let j = 0; j < F; j++) idx.push(centre, j + 1, j);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

interface Built {
  id: SegId;
  curve: CatmullRomCurve3;
  group: Group;
  pick: Mesh;
}

export class CoronaryScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private pickScene = new Scene();
  private camera = new PerspectiveCamera(32, 1, 50, 1200);
  private heart: Mesh;
  private great: Mesh[] = [];
  private vessels = new Group();
  private built: Built[] = [];
  private labels = new Map<SegId, HTMLSpanElement>();
  private look: Look = "3d";
  private numbers = true;
  private alpha = 0;
  private beta = 0;
  private model: Model | null = null;
  private frame = 0;
  private resizeObs: ResizeObserver;
  private disposables: { dispose: () => void }[] = [];
  private drag: { x: number; y: number; moved: number; alpha: number; beta: number } | null = null;

  constructor(
    private host: HTMLElement,
    private labelHost: HTMLElement,
    private onPick: (id: SegId) => void,
    private onView: (alpha: number, beta: number) => void,
  ) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.domElement.style.touchAction = "none";
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.setAttribute("role", "img");
    this.renderer.domElement.setAttribute("aria-label", "3D coronary tree. Drag to change the C-arm angle; tap an artery to mark a lesion.");
    host.prepend(this.renderer.domElement);

    // Lights travel with the camera so the side facing the viewer is always lit
    this.scene.add(new HemisphereLight(0xdfe6ff, 0x0a1233, 0.9), new AmbientLight(0xffffff, 0.15));
    const key = new DirectionalLight(0xffffff, 1.7);
    key.position.set(0.4, 0.6, 1);
    this.camera.add(key);
    this.scene.add(this.camera);

    const heartGeo = heartGeometry();
    this.heart = new Mesh(heartGeo, new MeshStandardMaterial({ color: 0x1b2b6e, roughness: 0.85, metalness: 0, transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide }));
    this.scene.add(this.heart);
    for (const [path, r] of [
      [AORTA_PATH, AORTA_RADIUS],
      [PULMONARY_PATH, PULMONARY_RADIUS],
    ] as const) {
      const m = new Mesh(new TubeGeometry(new CatmullRomCurve3(path.map(v3)), 32, r, 24, false), new MeshStandardMaterial({ color: 0x22369b, roughness: 0.7, side: DoubleSide }));
      this.great.push(m);
      this.scene.add(m);
    }
    this.scene.add(this.vessels);

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", this.down);
    el.addEventListener("pointermove", this.move);
    el.addEventListener("pointerup", this.up);
    el.addEventListener("pointercancel", this.cancel);
    el.addEventListener("keydown", this.key);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(host);
    this.resize();
  }

  /* ---------------------------------------------------------------- state */

  setModel(m: Model) {
    this.model = m;
    this.rebuild();
  }

  setView(alpha: number, beta: number) {
    this.alpha = alpha;
    this.beta = beta;
    const { d, v } = cArmBasis(alpha, beta), iso = v3(TARGET);
    this.camera.position.copy(iso).addScaledVector(v3(d), CAMERA_DISTANCE);
    this.camera.up.copy(v3(v));
    this.camera.lookAt(iso);
    this.camera.updateMatrixWorld(true);
    this.request();
  }

  setLook(look: Look) {
    this.look = look;
    this.rebuild();
  }

  setNumbers(on: boolean) {
    this.numbers = on;
    this.request();
  }

  /** PNG of the current picture */
  snapshot() {
    this.render();
    return this.renderer.domElement.toDataURL("image/png");
  }

  /* ---------------------------------------------------------------- geometry */

  private rebuild() {
    const m = this.model;
    if (!m) return;
    for (const b of this.built) {
      b.group.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      b.pick.geometry.dispose();
    }
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
    this.vessels.clear();
    this.pickScene.clear();
    this.built = [];

    const angio = this.look === "angio";
    const scale = angio ? 1.1 : 1.6;
    // In the angiogram, vessels beyond an occlusion fill only faintly (collaterals)
    const faint = new Set<SegId>();
    for (const [id, mk] of Object.entries(m.marks) as [SegId, Mark][]) if (mk.severity === 100) downstream(id).forEach((x) => faint.add(x));
    const diffuse = new Set(m.diffuse), active = new Set(m.active);

    const mat = (hex: number, opts: { faint?: boolean; glow?: boolean } = {}): Material => {
      let material: Material;
      if (angio) {
        // Contrast-filled lumen: darkest along the centre line, where the beam crosses the most contrast
        material = new ShaderMaterial({
          uniforms: { core: { value: new Color(opts.faint ? 0x8d9395 : 0x2b2e30) }, edge: { value: new Color(opts.faint ? 0x9da3a5 : 0x6f7577) } },
          vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
          fragmentShader: "uniform vec3 core; uniform vec3 edge; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(normalize(vN), normalize(vV))), 0.55); gl_FragColor = vec4(mix(edge, core, f), 1.0); }",
          depthTest: false,
          depthWrite: false,
        });
      } else {
        const c = new Color(hex);
        material = new MeshStandardMaterial({ color: c, emissive: opts.glow ? c.clone().multiplyScalar(0.55) : new Color(0x1b2a6b), roughness: 0.4, metalness: 0.05 });
      }
      this.disposables.push(material);
      return material;
    };

    for (const s of buildSegments(m.dominance)) {
      if ((s.id === "15" && m.dominance === "right") || (["4", "16", "16a", "16b", "16c"].includes(s.id) && m.dominance === "left")) continue;
      const curve = new CatmullRomCurve3(s.points.map(v3), false, "centripetal");
      const mk = m.marks[s.id];
      const wide = mk && mk.span > 1 ? 0.3 : 0.11;
      const isDiffuse = diffuse.has(s.id);
      const seed = s.id.charCodeAt(0) * 7 + s.id.length * 13;
      const radius = (u: number) => {
        let r = (s.r[0] + (s.r[1] - s.r[0]) * u) * scale;
        if (isDiffuse) r *= 0.62 * (1 + 0.14 * Math.sin(u * 38 + seed));
        if (mk) {
          if (mk.severity === 100) r *= u < 0.36 ? 1 : u < 0.5 ? 1 - (u - 0.36) / 0.14 : 0;
          else {
            const red = mk.severity === 30 ? 0.35 : mk.severity / 100;
            r *= 1 - red * Math.exp(-(((u - 0.5) / wide) ** 2));
          }
        }
        return r;
      };
      const group = new Group();
      const colour = mk && !angio ? severityHex(mk.severity) : 0xa3b4ee;
      const vesselMat = mat(colour, { faint: faint.has(s.id), glow: !!mk });
      group.renderOrder = faint.has(s.id) ? 0 : 1;
      group.add(new Mesh(variableTube(curve, radius), vesselMat));
      // Round joint at the start so segments meet smoothly
      const joint = new Mesh(new SphereGeometry(radius(0), 12, 8), vesselMat);
      joint.position.copy(curve.getPointAt(0));
      group.add(joint);
      if (active.has(s.id)) {
        const glow = new MeshBasicMaterial({ color: 0xf5b301, transparent: true, opacity: angio ? 0.35 : 0.28, depthWrite: false });
        this.disposables.push(glow);
        group.add(new Mesh(variableTube(curve, (u) => (s.r[0] + (s.r[1] - s.r[0]) * u) * scale + 2.6, 48, 10), glow));
      }
      this.vessels.add(group);

      const pick = new Mesh(new TubeGeometry(curve, 24, 4.5, 6, false), new MeshBasicMaterial());
      pick.userData.seg = s.id;
      this.pickScene.add(pick);
      this.built.push({ id: s.id, curve, group, pick });
    }

    // Heart and great vessels: solid in 3D, a faint shadow on the angiogram
    const hm = this.heart.material as MeshStandardMaterial;
    hm.visible = !angio;
    this.great.forEach((g) => (g.visible = !angio));
    this.renderer.setClearColor(angio ? 0xa4aaac : 0x000000, angio ? 1 : 0);
    this.syncLabels();
    this.request();
  }

  /* ---------------------------------------------------------------- labels */

  private syncLabels() {
    const ids = new Set(this.built.map((b) => b.id));
    for (const [id, el] of this.labels)
      if (!ids.has(id)) {
        el.remove();
        this.labels.delete(id);
      }
    for (const id of ids)
      if (!this.labels.has(id)) {
        const el = document.createElement("span");
        el.textContent = id;
        el.className = "seg-label";
        this.labelHost.appendChild(el);
        this.labels.set(id, el);
      }
  }

  private placeLabels() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    const { d } = cArmBasis(this.alpha, this.beta), dv = v3(d), iso = v3(TARGET);
    const active = new Set(this.model?.active ?? []);
    const p = new Vector3(), q = new Vector3();
    for (const b of this.built) {
      const el = this.labels.get(b.id);
      if (!el) continue;
      if (!this.numbers) {
        el.style.display = "none";
        continue;
      }
      const u = LABEL_AT[b.id] ?? 0.5;
      b.curve.getPointAt(u, p);
      const behind = this.look === "3d" && p.clone().sub(iso).dot(dv) < -12;
      b.curve.getPointAt(Math.min(u + 0.05, 1), q);
      const a = p.clone().project(this.camera), c = q.project(this.camera);
      const sx = ((a.x + 1) / 2) * w, sy = ((1 - a.y) / 2) * h;
      // Offset sideways from the vessel on screen
      let tx = ((c.x - a.x) * w) / 2, ty = (-(c.y - a.y) * h) / 2;
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      const off = 13;
      el.style.display = "";
      el.style.transform = `translate(${sx - ty * off}px, ${sy + tx * off}px) translate(-50%, -50%)`;
      el.style.opacity = behind ? "0.4" : "1";
      if (active.has(b.id)) el.dataset.active = "";
      else delete el.dataset.active;
    }
  }

  /* ---------------------------------------------------------------- input */

  private down = (e: PointerEvent) => {
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      /* not capturable (synthetic event); dragging still works inside the canvas */
    }
    this.drag = { x: e.clientX, y: e.clientY, moved: 0, alpha: this.alpha, beta: this.beta };
  };
  private move = (e: PointerEvent) => {
    if (!this.drag) return;
    const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
    this.drag.moved = Math.max(this.drag.moved, Math.hypot(dx, dy));
    if (this.drag.moved < 4) return;
    const alpha = Math.max(-120, Math.min(120, this.drag.alpha - dx * 0.45));
    const beta = Math.max(-45, Math.min(45, this.drag.beta + dy * 0.35));
    this.setView(alpha, beta);
    this.onView(alpha, beta);
  };
  private up = (e: PointerEvent) => {
    const d = this.drag;
    this.drag = null;
    if (d && d.moved < 6) this.pick(e.clientX, e.clientY);
  };
  private cancel = () => {
    this.drag = null;
  };
  private key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [5, 0], ArrowRight: [-5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[e.key];
    if (!step) return;
    e.preventDefault();
    const alpha = Math.max(-120, Math.min(120, this.alpha + step[0])), beta = Math.max(-45, Math.min(45, this.beta + step[1]));
    this.setView(alpha, beta);
    this.onView(alpha, beta);
  };

  private pick(x: number, y: number) {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    const ray = new Raycaster();
    ray.setFromCamera(ndc, this.camera);
    // The heart is see-through, so the nearest vessel under the pointer wins, front or back
    const hit = ray.intersectObjects(this.pickScene.children, false).find((h) => (h.object as Object3D).userData.seg);
    if (hit) this.onPick(hit.object.userData.seg as SegId);
  }

  /* ---------------------------------------------------------------- render */

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.camera.aspect = w / h;
    // Keep the whole heart in frame on narrow screens
    this.camera.fov = w / h < 1 ? 32 / Math.max(w / h, 0.7) : 32;
    this.camera.updateProjectionMatrix();
    this.request();
  }

  private request() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  }

  private render() {
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.resizeObs.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener("pointerdown", this.down);
    el.removeEventListener("pointermove", this.move);
    el.removeEventListener("pointerup", this.up);
    el.removeEventListener("pointercancel", this.cancel);
    el.removeEventListener("keydown", this.key);
    this.scene.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: Material) => m.dispose());
      }
    });
    this.pickScene.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    for (const l of this.labels.values()) l.remove();
    this.renderer.dispose();
    el.remove();
  }
}
