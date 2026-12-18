/**
 * 3D coronary anatomy for the SYNTAX tool: a stylised heart and the centre-lines of the 25 SYNTAX segments,
 * laid on the heart surface along the AV and interventricular grooves.
 *
 * Coordinates follow the cath lab simulator (D:/coronary-angiography, lib/projection.ts): millimetres in the
 * patient frame, +X patient left, +Y cranial, +Z anterior. C-arm angles use the DICOM convention: alpha > 0 is
 * LAO, < 0 RAO; beta > 0 cranial, < 0 caudal. The image is seen from the detector side, so at AP the patient's
 * left is on the image right.
 *
 * This is a teaching model of one typical anatomy, not a patient's anatomy. No three.js here, so it can be tested.
 */
import type { Dominance, SegId } from "./syntax-score";

export type V3 = [number, number, number];

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => mul(a, 1 / len(a));
export const dist = (a: V3, b: V3) => len(sub(a, b));

/* ---------------------------------------------------------------- heart */

/** Centre of the base (atria side) and the apex */
const BASE: V3 = [-8, 22, -12];
const APEX: V3 = [48, -52, 38];
const LENGTH = dist(BASE, APEX);
const R_MAX = 46;
/** Long axis, base to apex */
const AXIS = unit(sub(APEX, BASE));
/** Anterior direction across the long axis (φ = 0°) */
const E_ANT = unit(sub([0, 0, 1], mul(AXIS, AXIS[2])));
/** Patient-left direction across the long axis (φ = 90°) */
const E_LEFT = ((v: V3) => (v[0] > 0 ? v : mul(v, -1)))(unit(cross(E_ANT, AXIS)));

/** Heart radius along the long axis: full at the base third, closing to a point at the apex */
export function heartRadius(t: number) {
  if (t <= 0.25) return R_MAX * (0.85 + 0.15 * Math.sin(((Math.max(t, 0) / 0.25) * Math.PI) / 2));
  if (t >= 1) return 0;
  return R_MAX * Math.pow(Math.cos((((t - 0.25) / 0.75) * Math.PI) / 2), 0.7);
}

/**
 * A point on (or `lift` mm above) the heart surface. t runs along the long axis, 0 at the base and 1 at the apex;
 * phi is the angle round the axis in degrees: 0 anterior, 90 patient left, 180 posterior, 270 patient right.
 * The front-to-back depth is a little flatter than the width.
 */
export function surface(t: number, phiDeg: number, lift = 0): V3 {
  const p = (phiDeg * Math.PI) / 180, r = heartRadius(t) + lift;
  return add(add(BASE, mul(AXIS, t * LENGTH)), add(mul(E_ANT, 0.85 * r * Math.cos(p)), mul(E_LEFT, r * Math.sin(p))));
}

/** Inverse of surface(): the (t, phi) of a point near the surface */
export function surfaceCoords(p: V3): [number, number] {
  const rel = sub(p, BASE), t = dot(rel, AXIS) / LENGTH;
  const q = sub(rel, mul(AXIS, t * LENGTH));
  const phi = (Math.atan2(dot(q, E_LEFT), dot(q, E_ANT) / 0.85) * 180) / Math.PI;
  return [t, (phi + 360) % 360];
}

/** Shortest turn from one angle to another, in degrees */
const turn = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** Isocentre for the C-arm: the middle of the heart */
export const ISOCENTRE: V3 = add(BASE, mul(AXIS, LENGTH * 0.42));

/* ---------------------------------------------------------------- great vessels */

/** Aortic root centre, just above the base, slightly anterior and to the left of the base centre */
export const AORTIC_ROOT: V3 = add(add(add(BASE, mul(AXIS, -4)), mul(E_ANT, 10)), mul(E_LEFT, 6));
export const AORTA_RADIUS = 13;
export const AORTA_PATH: V3[] = [add(AORTIC_ROOT, mul(AXIS, 6)), AORTIC_ROOT, add(AORTIC_ROOT, [-4, 38, -4]), add(AORTIC_ROOT, [-6, 72, -14])];
const PA_START = surface(0.02, 40, -10);
export const PULMONARY_PATH: V3[] = [PA_START, add(PA_START, [8, 26, -2]), add(PA_START, [22, 44, -20])];
export const PULMONARY_RADIUS = 11;

/* ---------------------------------------------------------------- coronary segments */

type Way = [number, number] | V3;
interface Spec {
  id: SegId;
  /** Where the segment starts: an ostium, a surface point, or a point part-way along its parent */
  from: "lm-ostium" | "rca-ostium" | { parent: SegId; at: number } | [number, number];
  /** Surface waypoints [t, phi] */
  via: [number, number][];
  /** Lumen radius in mm at the start and the end */
  r: [number, number];
  parent: SegId | null;
}

const SPECS: Spec[] = [
  // Right coronary: right AV groove from the anterior right sinus round to the crux
  { id: "1", from: "rca-ostium", via: [[0.08, 302], [0.1, 286]], r: [1.9, 1.8], parent: null },
  { id: "2", from: [0.1, 286], via: [[0.11, 262], [0.12, 240]], r: [1.8, 1.6], parent: "1" },
  { id: "3", from: [0.12, 240], via: [[0.12, 222], [0.12, 205]], r: [1.6, 1.4], parent: "2" },
  { id: "4", from: [0.12, 205], via: [[0.3, 202], [0.55, 200], [0.78, 198]], r: [1.1, 0.55], parent: "3" },
  { id: "16", from: [0.12, 205], via: [[0.12, 191], [0.13, 178]], r: [1.1, 0.9], parent: "3" },
  { id: "16a", from: { parent: "16", at: 0.3 }, via: [[0.22, 196], [0.32, 194]], r: [0.7, 0.4], parent: "16" },
  { id: "16b", from: { parent: "16", at: 0.62 }, via: [[0.22, 187], [0.34, 185]], r: [0.7, 0.4], parent: "16" },
  { id: "16c", from: { parent: "16", at: 0.98 }, via: [[0.22, 177], [0.35, 175]], r: [0.7, 0.4], parent: "16" },
  // Left main, LAD down the anterior interventricular groove, diagonals onto the lateral wall
  { id: "5", from: "lm-ostium", via: [[0.06, 35]], r: [2.3, 2.2], parent: null },
  { id: "6", from: [0.06, 35], via: [[0.18, 26], [0.32, 21]], r: [1.9, 1.6], parent: "5" },
  { id: "7", from: [0.32, 21], via: [[0.5, 17], [0.68, 14]], r: [1.5, 1.2], parent: "6" },
  { id: "8", from: [0.68, 14], via: [[0.84, 11], [0.96, 6]], r: [1.1, 0.5], parent: "7" },
  { id: "9", from: { parent: "6", at: 0.95 }, via: [[0.4, 42], [0.5, 62], [0.6, 76]], r: [1.0, 0.5], parent: "6" },
  { id: "9a", from: { parent: "9", at: 0.4 }, via: [[0.55, 50], [0.66, 56]], r: [0.7, 0.4], parent: "9" },
  { id: "10", from: { parent: "7", at: 0.45 }, via: [[0.56, 34], [0.68, 56], [0.77, 70]], r: [0.9, 0.5], parent: "7" },
  { id: "10a", from: { parent: "10", at: 0.45 }, via: [[0.73, 46], [0.84, 52]], r: [0.6, 0.35], parent: "10" },
  // Circumflex round the left AV groove; ramus, marginals and posterolaterals onto the lateral and posterior walls
  { id: "11", from: [0.06, 35], via: [[0.08, 68], [0.1, 100]], r: [1.7, 1.5], parent: "5" },
  { id: "12", from: [0.06, 35], via: [[0.2, 56], [0.38, 76]], r: [1.0, 0.6], parent: "5" },
  { id: "12a", from: { parent: "11", at: 0.92 }, via: [[0.25, 104], [0.45, 111], [0.6, 114]], r: [1.0, 0.5], parent: "11" },
  { id: "13", from: [0.1, 100], via: [[0.11, 130], [0.12, 160]], r: [1.3, 1.0], parent: "11" },
  { id: "12b", from: { parent: "13", at: 0.45 }, via: [[0.3, 138], [0.5, 143], [0.62, 146]], r: [0.9, 0.5], parent: "13" },
  { id: "14", from: [0.12, 160], via: [[0.25, 163], [0.42, 166]], r: [0.9, 0.6], parent: "13" },
  { id: "14a", from: { parent: "14", at: 0.35 }, via: [[0.32, 154], [0.45, 151]], r: [0.6, 0.35], parent: "14" },
  { id: "14b", from: { parent: "14", at: 0.7 }, via: [[0.42, 175], [0.52, 179]], r: [0.6, 0.35], parent: "14" },
  { id: "15", from: [0.12, 160], via: [[0.12, 184], [0.13, 205], [0.4, 202], [0.75, 198]], r: [1.2, 0.55], parent: "13" },
];

export const SEGMENT_PARENT: Record<SegId, SegId | null> = Object.fromEntries(SPECS.map((s) => [s.id, s.parent])) as Record<SegId, SegId | null>;

export interface Segment3D {
  id: SegId;
  /** Dense centre-line, proximal to distal */
  points: V3[];
  r: [number, number];
  parent: SegId | null;
}

/** Point at fraction `at` of a polyline's length */
export function along(points: V3[], at: number): V3 {
  const lens = points.slice(1).map((p, i) => dist(p, points[i]));
  let target = lens.reduce((a, b) => a + b, 0) * Math.min(Math.max(at, 0), 1);
  for (let i = 0; i < lens.length; i++) {
    if (target <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? Math.min(target / lens[i], 1) : 0;
      return add(points[i], mul(sub(points[i + 1], points[i]), k));
    }
    target -= lens[i];
  }
  return points[points.length - 1];
}

/** Ostium on the aortic root wall, facing a target point */
function ostium(toward: V3): V3 {
  const dir = sub(toward, AORTIC_ROOT);
  const flat = unit(sub(dir, mul(AXIS, dot(dir, AXIS))));
  return add(AORTIC_ROOT, mul(flat, AORTA_RADIUS - 1));
}

const STEPS = 10;

/**
 * Build the centre-lines. Waypoints are interpolated in (t, phi) and mapped onto the surface, lifted by the
 * vessel radius so the vessel sits on the heart. In left dominance the RCA is small and the circumflex large.
 */
export function buildSegments(dominance: Dominance): Segment3D[] {
  const out = new Map<SegId, Segment3D>();
  for (const s of SPECS) {
    const scale = dominance === "left" ? (["1", "2", "3"].includes(s.id) ? 0.6 : ["11", "13", "14", "15"].includes(s.id) ? 1.2 : 1) : 1;
    const r: [number, number] = [s.r[0] * scale, s.r[1] * scale];
    const ways: Way[] = [];
    let start: V3 | null = null;
    if (s.from === "lm-ostium" || s.from === "rca-ostium") {
      // Leave the aortic root outwards just above the base, then drop onto the surface
      start = ostium(surface(s.via[0][0], s.via[0][1], 1.5));
      ways.push([-0.03, s.via[0][1] + (s.from === "rca-ostium" ? 8 : -8)]);
    }
    else if ("parent" in (s.from as object)) {
      const f = s.from as { parent: SegId; at: number };
      start = along(out.get(f.parent)!.points, f.at);
    } else ways.push(s.from as [number, number]);
    ways.push(...s.via);

    const pts: V3[] = [];
    if (start) pts.push(start);
    const branch = start && typeof s.from === "object" && !Array.isArray(s.from);
    // The first surface leg from a 3D start point is a straight blend onto the surface
    for (let i = 0; i < ways.length; i++) {
      const w = ways[i] as [number, number];
      if (i === 0 && !start) {
        pts.push(surface(w[0], w[1], 1.5 + r[0]));
        continue;
      }
      // A branch starts on its parent, so its first leg also follows the surface from there
      const prev = i === 0 ? (branch ? surfaceCoords(start!) : null) : (ways[i - 1] as [number, number]);
      for (let k = 1; k <= STEPS; k++) {
        const f = k / STEPS;
        const lift = 1.5 + r[0] + (r[1] - r[0]) * ((i - 1 + f) / Math.max(1, ways.length - 1));
        if (prev) pts.push(surface(prev[0] + (w[0] - prev[0]) * f, prev[1] + turn(prev[1], w[1]) * f, lift));
        else {
          const target = surface(w[0], w[1], lift);
          pts.push(add(start!, mul(sub(target, start!), f)));
        }
      }
    }
    out.set(s.id, { id: s.id, points: pts, r, parent: s.parent });
  }
  return [...out.values()];
}

/** Every segment downstream of `id` (its branches and their branches) */
export function downstream(id: SegId): SegId[] {
  const kids = SPECS.filter((s) => s.parent === id).map((s) => s.id);
  return kids.flatMap((k) => [k, ...downstream(k)]);
}

/* ---------------------------------------------------------------- C-arm */

export interface CArmBasis {
  /** isocentre → detector */
  d: V3;
  /** image right */
  u: V3;
  /** image up */
  v: V3;
}

/** Imaging basis for positioner angles in degrees (same formulas as the cath lab simulator) */
export function cArmBasis(alphaDeg: number, betaDeg: number): CArmBasis {
  const a = (alphaDeg * Math.PI) / 180, b = (betaDeg * Math.PI) / 180;
  const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b);
  return { d: [cb * sa, sb, cb * ca], u: [ca, 0, -sa], v: [-sb * sa, cb, -sb * ca] };
}

export function angleLabel(alpha: number, beta: number) {
  const a = Math.round(alpha), b = Math.round(beta);
  const p = a === 0 ? "AP" : a > 0 ? `LAO ${a}°` : `RAO ${-a}°`;
  const s = b === 0 ? "" : b > 0 ? ` · CRAN ${b}°` : ` · CAUD ${-b}°`;
  return p + s;
}

export interface View {
  id: string;
  name: string;
  alpha: number;
  beta: number;
  shows: string;
}

/** Standard angiographic views */
export const VIEWS: View[] = [
  { id: "rao-caud", name: "RAO caudal", alpha: -30, beta: -25, shows: "LM, proximal LCx and OM origins" },
  { id: "rao-cran", name: "RAO cranial", alpha: -30, beta: 30, shows: "Mid and distal LAD, diagonal origins" },
  { id: "ap-cran", name: "AP cranial", alpha: 0, beta: 35, shows: "Mid LAD and diagonals" },
  { id: "lao-cran", name: "LAO cranial", alpha: 40, beta: 30, shows: "LAD and diagonals spread apart; distal RCA" },
  { id: "spider", name: "LAO caudal (spider)", alpha: 45, beta: -30, shows: "LM bifurcation, proximal LAD and LCx" },
  { id: "ap-caud", name: "AP caudal", alpha: 0, beta: -30, shows: "LM, proximal LCx and OMs" },
  { id: "lao", name: "LAO 40°", alpha: 40, beta: 0, shows: "RCA from ostium to crux" },
  { id: "rao", name: "RAO 30°", alpha: -30, beta: 0, shows: "Mid RCA and PDA" },
];
