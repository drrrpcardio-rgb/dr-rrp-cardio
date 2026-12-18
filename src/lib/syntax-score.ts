/**
 * SYNTAX score I: coronary segments, lesion model, scoring and the drafted CAG report.
 *
 * Scoring follows the published algorithm: Sianos G, et al. The SYNTAX Score: an angiographic tool
 * grading the complexity of coronary artery disease. EuroIntervention 2005;1:219-227.
 * Segment weights are the modified Leaman weights from that paper (Table 1).
 *
 * Pure data and functions, no React, so the tests can run it directly with Node.
 */

export type Dominance = "right" | "left";

export type SegId =
  | "1" | "2" | "3" | "4" | "16" | "16a" | "16b" | "16c"
  | "5" | "6" | "7" | "8" | "9" | "9a" | "10" | "10a"
  | "11" | "12" | "12a" | "12b" | "13" | "14" | "14a" | "14b" | "15";

export type Vessel = "LM" | "LAD" | "LCx" | "Ramus" | "RCA";

export interface Segment {
  id: SegId;
  name: string;
  short: string;
  vessel: Vessel;
  /** Leaman weight in right and left dominance; null when the segment is absent in that system */
  weight: { right: number | null; left: number | null };
}

export const SEGMENTS: Segment[] = [
  { id: "1", name: "Proximal RCA", short: "prox RCA", vessel: "RCA", weight: { right: 1, left: 0 } },
  { id: "2", name: "Mid RCA", short: "mid RCA", vessel: "RCA", weight: { right: 1, left: 0 } },
  { id: "3", name: "Distal RCA", short: "dist RCA", vessel: "RCA", weight: { right: 1, left: 0 } },
  { id: "4", name: "Posterior descending artery (from RCA)", short: "R-PDA", vessel: "RCA", weight: { right: 1, left: null } },
  { id: "16", name: "Posterolateral branch (from RCA)", short: "R-PLB", vessel: "RCA", weight: { right: 0.5, left: null } },
  { id: "16a", name: "First posterolateral branch (from RCA)", short: "R-PL 1", vessel: "RCA", weight: { right: 0.5, left: null } },
  { id: "16b", name: "Second posterolateral branch (from RCA)", short: "R-PL 2", vessel: "RCA", weight: { right: 0.5, left: null } },
  { id: "16c", name: "Third posterolateral branch (from RCA)", short: "R-PL 3", vessel: "RCA", weight: { right: 0.5, left: null } },
  { id: "5", name: "Left main", short: "LM", vessel: "LM", weight: { right: 5, left: 6 } },
  { id: "6", name: "Proximal LAD", short: "prox LAD", vessel: "LAD", weight: { right: 3.5, left: 3.5 } },
  { id: "7", name: "Mid LAD", short: "mid LAD", vessel: "LAD", weight: { right: 2.5, left: 2.5 } },
  { id: "8", name: "Apical LAD", short: "apical LAD", vessel: "LAD", weight: { right: 1, left: 1 } },
  { id: "9", name: "First diagonal", short: "D1", vessel: "LAD", weight: { right: 1, left: 1 } },
  { id: "9a", name: "First diagonal a", short: "D1a", vessel: "LAD", weight: { right: 1, left: 1 } },
  { id: "10", name: "Second diagonal", short: "D2", vessel: "LAD", weight: { right: 0.5, left: 0.5 } },
  { id: "10a", name: "Second diagonal a", short: "D2a", vessel: "LAD", weight: { right: 0.5, left: 0.5 } },
  { id: "11", name: "Proximal circumflex", short: "prox LCx", vessel: "LCx", weight: { right: 1.5, left: 2.5 } },
  { id: "12", name: "Intermediate / anterolateral (ramus)", short: "ramus", vessel: "Ramus", weight: { right: 1, left: 1 } },
  { id: "12a", name: "First obtuse marginal", short: "OM1", vessel: "LCx", weight: { right: 1, left: 1 } },
  { id: "12b", name: "Second obtuse marginal", short: "OM2", vessel: "LCx", weight: { right: 1, left: 1 } },
  { id: "13", name: "Distal circumflex", short: "dist LCx", vessel: "LCx", weight: { right: 0.5, left: 1.5 } },
  { id: "14", name: "Left posterolateral", short: "L-PL", vessel: "LCx", weight: { right: 0.5, left: 1 } },
  { id: "14a", name: "Left posterolateral a", short: "L-PL a", vessel: "LCx", weight: { right: 0.5, left: 1 } },
  { id: "14b", name: "Left posterolateral b", short: "L-PL b", vessel: "LCx", weight: { right: 0.5, left: 1 } },
  { id: "15", name: "Posterior descending artery (from LCx)", short: "L-PDA", vessel: "LCx", weight: { right: null, left: 1 } },
];

const SEG_BY_ID = new Map(SEGMENTS.map((s) => [s.id, s]));
export const segById = (id: SegId) => SEG_BY_ID.get(id)!;
export const segmentExists = (id: SegId, d: Dominance) => segById(id).weight[d] !== null;
export const segWeight = (id: SegId, d: Dominance) => segById(id).weight[d] ?? 0;
/** Segments with weight 0 (the non-dominant RCA in left dominance) are drawn and reported but not scored */
export const segmentScored = (id: SegId, d: Dominance) => segWeight(id, d) > 0;

export const VESSEL_NAMES: Record<Vessel, string> = {
  LM: "Left main",
  LAD: "Left anterior descending (LAD)",
  LCx: "Left circumflex (LCx)",
  Ramus: "Ramus intermedius",
  RCA: "Right coronary artery (RCA)",
};
export const VESSEL_ORDER: Vessel[] = ["LM", "LAD", "LCx", "Ramus", "RCA"];

/** Diameter stenosis. Below 50% is reported but not scored. 100 is a total occlusion. */
export const SEVERITIES = [30, 50, 60, 70, 80, 90, 95, 99, 100] as const;
export type Severity = (typeof SEVERITIES)[number];
export const severityLabel = (s: Severity) => (s === 30 ? "<50%" : s === 100 ? "100%, occluded" : `${s}%`);

export type SideBranch = "none" | "small" | "large" | "both";
export type MedinaBit = 0 | 1;
export type Medina = [MedinaBit, MedinaBit, MedinaBit];

export interface Occlusion {
  /** Older than 3 months, or age unknown */
  over3Months: boolean;
  bluntStump: boolean;
  bridging: boolean;
  /** Segments not visible beyond the occlusion before the first visualised segment */
  nonVisibleSegments: number;
  sideBranch: SideBranch;
}

export interface Lesion {
  id: string;
  segments: SegId[];
  severity: Severity;
  occlusion: Occlusion;
  /** Number of diseased segments at a trifurcation (0 = not a trifurcation lesion) */
  trifurcation: 0 | 1 | 2 | 3 | 4;
  /** Medina classification; null = not a bifurcation lesion */
  medina: Medina | null;
  angulationUnder70: boolean;
  aortoOstial: boolean;
  severeTortuosity: boolean;
  lengthOver20: boolean;
  heavyCalcification: boolean;
  thrombus: boolean;
  note: string;
}

export const DEFAULT_OCCLUSION: Occlusion = { over3Months: true, bluntStump: false, bridging: false, nonVisibleSegments: 0, sideBranch: "none" };

export function newLesion(id: string, segments: SegId[] = []): Lesion {
  return {
    id,
    segments,
    severity: 70,
    occlusion: { ...DEFAULT_OCCLUSION },
    trifurcation: 0,
    medina: null,
    angulationUnder70: false,
    aortoOstial: false,
    severeTortuosity: false,
    lengthOver20: false,
    heavyCalcification: false,
    thrombus: false,
    note: "",
  };
}

/** Medina (proximal main, distal main, side branch) to the SYNTAX bifurcation type A–G */
const MEDINA_TYPE: Record<string, "A" | "B" | "C" | "D" | "E" | "F" | "G"> = { "100": "A", "010": "B", "110": "C", "111": "D", "001": "E", "101": "F", "011": "G" };
export const bifurcationType = (m: Medina) => MEDINA_TYPE[m.join("")] ?? null;

export interface ScoreItem {
  label: string;
  points: number;
}
export interface LesionScore {
  lesion: Lesion;
  scored: boolean;
  items: ScoreItem[];
  total: number;
}

const fmtW = (w: number) => (Number.isInteger(w) ? String(w) : w.toFixed(1));

/** Score one lesion. Lesions below 50%, or with no scored segment, score 0. */
export function scoreLesion(l: Lesion, d: Dominance): LesionScore {
  const segs = l.segments.filter((s) => segmentScored(s, d));
  if (l.severity < 50 || segs.length === 0) return { lesion: l, scored: false, items: [], total: 0 };

  const items: ScoreItem[] = [];
  const to = l.severity === 100;
  const mult = to ? 5 : 2;
  for (const s of sortSegments(segs)) {
    const w = segWeight(s, d);
    items.push({ label: `Segment ${s} (${segById(s).short}) weight ${fmtW(w)} × ${mult}`, points: w * mult });
  }
  if (to) {
    const o = l.occlusion;
    if (o.over3Months) items.push({ label: "Occlusion > 3 months or age unknown", points: 1 });
    if (o.bluntStump) items.push({ label: "Blunt stump", points: 1 });
    if (o.bridging) items.push({ label: "Bridging collaterals", points: 1 });
    if (o.nonVisibleSegments > 0) items.push({ label: `${o.nonVisibleSegments} non-visible segment${o.nonVisibleSegments > 1 ? "s" : ""} beyond the occlusion`, points: o.nonVisibleSegments });
    if (o.sideBranch !== "none") items.push({ label: "Side branch at the occlusion", points: 1 });
  }
  if (l.trifurcation > 0) items.push({ label: `Trifurcation, ${l.trifurcation} diseased segment${l.trifurcation > 1 ? "s" : ""}`, points: l.trifurcation + 2 });
  if (l.medina) {
    const t = bifurcationType(l.medina);
    if (t) {
      items.push({ label: `Bifurcation type ${t} (Medina ${l.medina.join(",")})`, points: "ABC".includes(t) ? 1 : 2 });
      if (l.angulationUnder70) items.push({ label: "Bifurcation angle < 70°", points: 1 });
    }
  }
  if (l.aortoOstial) items.push({ label: "Aorto-ostial", points: 1 });
  if (l.severeTortuosity) items.push({ label: "Severe tortuosity", points: 2 });
  if (l.lengthOver20) items.push({ label: "Length > 20 mm", points: 1 });
  if (l.heavyCalcification) items.push({ label: "Heavy calcification", points: 2 });
  if (l.thrombus) items.push({ label: "Thrombus", points: 1 });

  return { lesion: l, scored: true, items, total: items.reduce((a, i) => a + i.points, 0) };
}

export type Tertile = "low" | "intermediate" | "high";
/** SYNTAX tertiles: low ≤ 22, intermediate 23–32, high ≥ 33 */
export const tertile = (score: number): Tertile => (score <= 22 ? "low" : score <= 32 ? "intermediate" : "high");

export interface CaseScore {
  lesions: LesionScore[];
  diffuse: { segments: SegId[]; points: number };
  total: number;
  tertile: Tertile;
}

export function scoreCase(lesions: Lesion[], diffuse: SegId[], d: Dominance): CaseScore {
  const ls = lesions.map((l) => scoreLesion(l, d));
  const ds = sortSegments(diffuse.filter((s) => segmentScored(s, d)));
  const total = ls.reduce((a, l) => a + l.total, 0) + ds.length;
  return { lesions: ls, diffuse: { segments: ds, points: ds.length }, total, tertile: tertile(total) };
}

const ORDER = new Map(SEGMENTS.map((s, i) => [s.id, i]));
export const sortSegments = (s: SegId[]) => [...new Set(s)].sort((a, b) => ORDER.get(a)! - ORDER.get(b)!);

/** Round to one decimal for display; SYNTAX scores move in steps of 0.5 */
export const fmtScore = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/* ---------------------------------------------------------------- report */

export interface Patient {
  name: string;
  age: string;
  sex: "" | "M" | "F";
  id: string;
  date: string;
  indication: string;
}

export interface Procedure {
  access: string;
  catheters: string;
  lvef: string;
  notes: string;
}

export interface CaseFile {
  patient: Patient;
  procedure: Procedure;
  dominance: Dominance;
  lesions: Lesion[];
  diffuse: SegId[];
}

export const EMPTY_CASE: CaseFile = {
  patient: { name: "", age: "", sex: "", id: "", date: "", indication: "" },
  procedure: { access: "Right radial", catheters: "", lvef: "", notes: "" },
  dominance: "right",
  lesions: [],
  diffuse: [],
};

/** A lesion's main vessel: the vessel of its first segment */
export const lesionVessel = (l: Lesion): Vessel | null => (l.segments.length ? segById(sortSegments(l.segments)[0]).vessel : null);

function segmentPhrase(segs: SegId[]) {
  const s = sortSegments(segs);
  const names = s.map((id) => segById(id).short);
  const nums = s.join(", ");
  return `${names.length > 1 ? `${names[0]} to ${names[names.length - 1]}` : names[0]} (segment${s.length > 1 ? "s" : ""} ${nums})`;
}

export function lesionFeatures(l: Lesion): string[] {
  const f: string[] = [];
  if (l.severity === 100) {
    const o = l.occlusion;
    f.push(o.over3Months ? "chronic or of unknown duration" : "less than 3 months old");
    if (o.bluntStump) f.push("blunt stump");
    if (o.bridging) f.push("bridging collaterals");
    if (o.nonVisibleSegments > 0) f.push(`${o.nonVisibleSegments} segment${o.nonVisibleSegments > 1 ? "s" : ""} not visualised beyond`);
    if (o.sideBranch !== "none") f.push(`side branch at the occlusion (${{ small: "< 1.5 mm", large: "≥ 1.5 mm", both: "< 1.5 mm and ≥ 1.5 mm" }[o.sideBranch]})`);
  }
  if (l.trifurcation) f.push(`trifurcation lesion, ${l.trifurcation} segment${l.trifurcation > 1 ? "s" : ""} diseased`);
  if (l.medina && bifurcationType(l.medina)) f.push(`bifurcation lesion, Medina ${l.medina.join(",")}${l.angulationUnder70 ? ", angle < 70°" : ""}`);
  if (l.aortoOstial) f.push("aorto-ostial");
  if (l.severeTortuosity) f.push("severe tortuosity");
  if (l.lengthOver20) f.push("length > 20 mm");
  if (l.heavyCalcification) f.push("heavy calcification");
  if (l.thrombus) f.push("thrombus");
  return f;
}

function lesionSentence(l: Lesion) {
  const what = l.severity === 100 ? "Total occlusion" : l.severity === 30 ? "Mild (< 50%) disease" : `${l.severity}% stenosis`;
  const feats = lesionFeatures(l);
  return `${what} of the ${segmentPhrase(l.segments)}${feats.length ? `: ${feats.join(", ")}` : ""}.${l.note.trim() ? ` ${l.note.trim()}` : ""}`;
}

/** Vessels with significant disease: ≥ 50% for the left main, ≥ 70% elsewhere. Ramus counts with the LCx. */
export function diseasedVessels(c: CaseFile) {
  const v = new Set<"LM" | "LAD" | "LCx" | "RCA">();
  for (const l of c.lesions) {
    for (const s of l.segments) {
      if (!segmentExists(s, c.dominance)) continue;
      const vessel = segById(s).vessel;
      if (vessel === "LM" && l.severity >= 50) v.add("LM");
      else if (vessel !== "LM" && l.severity >= 70) v.add(vessel === "Ramus" ? "LCx" : vessel);
    }
  }
  return v;
}

export function impression(c: CaseFile) {
  const v = diseasedVessels(c);
  const n = (["LAD", "LCx", "RCA"] as const).filter((x) => v.has(x)).length;
  const parts: string[] = [];
  if (v.has("LM")) parts.push("significant left main disease");
  if (n === 0 && !v.has("LM")) {
    const any = c.lesions.some((l) => l.segments.length);
    parts.push(any ? "non-obstructive coronary artery disease" : "normal epicardial coronary arteries");
  } else if (n > 0) parts.push(`${["", "single", "double", "triple"][n]} vessel disease`);
  const s = parts.join(" with ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function buildReport(c: CaseFile): string {
  const p = c.patient, pr = c.procedure;
  const score = scoreCase(c.lesions, c.diffuse, c.dominance);
  const lines: string[] = ["CORONARY ANGIOGRAM REPORT", ""];
  const who = [p.name.trim(), p.age.trim() && `${p.age.trim()} years`, p.sex === "M" ? "male" : p.sex === "F" ? "female" : ""].filter(Boolean).join(", ");
  if (who) lines.push(`Patient: ${who}`);
  if (p.id.trim()) lines.push(`ID: ${p.id.trim()}`);
  if (p.date) lines.push(`Date: ${p.date.split("-").reverse().join("-")}`);
  if (p.indication.trim()) lines.push(`Indication: ${p.indication.trim()}`);
  if (pr.access.trim()) lines.push(`Access: ${pr.access.trim()}`);
  if (pr.catheters.trim()) lines.push(`Catheters: ${pr.catheters.trim()}`);
  if (lines.length > 2) lines.push("");

  lines.push(`Dominance: ${c.dominance === "right" ? "right" : "left"}`, "");
  for (const v of VESSEL_ORDER) {
    const ls = c.lesions.filter((l) => l.segments.length && lesionVessel(l) === v);
    const diff = c.diffuse.filter((s) => segById(s).vessel === v && segmentExists(s, c.dominance));
    if (v === "Ramus" && !ls.length && !diff.length) continue;
    lines.push(`${VESSEL_NAMES[v]}:`);
    if (!ls.length && !diff.length) lines.push(v === "RCA" && c.dominance === "left" ? "  Non-dominant vessel. No significant stenosis." : "  No significant stenosis.");
    for (const l of ls) lines.push(`  ${lesionSentence(l)}`);
    if (diff.length) lines.push(`  Diffusely diseased or small calibre: ${diff.map((s) => `${segById(s).short} (${s})`).join(", ")}.`);
  }
  lines.push("");
  if (pr.lvef.trim()) lines.push(`LV function: ${/^\d+$/.test(pr.lvef.trim()) ? `EF ${pr.lvef.trim()}%` : pr.lvef.trim()}`);
  lines.push(`SYNTAX score I: ${fmtScore(score.total)} (${score.tertile})`, "", `Impression: ${impression(c)}.`);
  if (pr.notes.trim()) lines.push("", `Plan: ${pr.notes.trim()}`);
  return lines.join("\n");
}

/* ---------------------------------------------------------------- patient view */

export const PATIENT_VESSEL: Record<Vessel, { name: string; what: string }> = {
  LM: { name: "Left main artery", what: "is the short trunk that feeds the whole left side of the heart" },
  LAD: { name: "Front artery (LAD)", what: "supplies the front wall of the heart, its main pumping muscle" },
  LCx: { name: "Side artery (circumflex)", what: "wraps round to the side and back of the heart" },
  Ramus: { name: "Middle branch (ramus)", what: "is a branch between the front and side arteries" },
  RCA: { name: "Right artery (RCA)", what: "supplies the right side and the bottom of the heart" },
};

export function plainSeverity(s: Severity) {
  if (s === 100) return "completely blocked";
  if (s >= 90) return `very severely narrowed (about ${s}%)`;
  if (s >= 70) return `severely narrowed (about ${s}%)`;
  if (s >= 50) return `moderately narrowed (about ${s}%)`;
  return "mildly narrowed (less than half)";
}
