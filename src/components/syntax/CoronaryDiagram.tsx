"use client";

import { forwardRef, useId } from "react";
import { segById, segmentExists, type Dominance, type SegId, type Severity } from "@/lib/syntax-score";

/**
 * The coronary tree with the 25 SYNTAX segments, drawn as quadratic curves, in two layouts:
 * - "anatomic": a stylised anterior view of the heart, with the aorta and pulmonary trunk, the RCA in the
 *   right AV groove, the LAD down the interventricular groove to the apex and the LCx round the left border.
 *   Vessels taper from proximal to distal.
 * - "schematic": the flat tree diagram, right coronary on the left, left system on the right.
 */
type Curve = [number, number, number, number, number, number];
export type DiagramLayout = "anatomic" | "schematic";

interface Layout {
  viewBox: string;
  paths: Record<SegId, Curve>;
  width: (s: SegId) => number;
  /** Labels on the +normal side of the segment (the rest go on the −normal side) */
  flip: Set<SegId>;
  /** Small side branches: label just past the tip */
  tip: Set<SegId>;
  /** Fixed label positions where the automatic placement collides */
  labelAt?: Partial<Record<SegId, [number, number]>>;
  heart: string;
  patientLabels: { x: number; y: number; text: string; anchor?: "start" | "end" | "middle" }[];
}

const SCHEMATIC_MAJOR = new Set<SegId>(["1", "2", "3", "5", "6", "7", "11", "13"]);
const TIP = new Set<SegId>(["9a", "10a", "12a", "12b", "14a", "14b", "16a", "16b", "16c"]);

const SCHEMATIC: Layout = {
  viewBox: "120 30 500 465",
  paths: {
    "1": [262, 62, 200, 70, 168, 130],
    "2": [168, 130, 140, 200, 146, 270],
    "3": [146, 270, 156, 340, 210, 380],
    "4": [210, 380, 270, 420, 300, 480],
    "16": [210, 380, 262, 368, 322, 372],
    "16a": [240, 374, 248, 352, 256, 336],
    "16b": [272, 370, 282, 350, 292, 336],
    "16c": [304, 371, 316, 352, 330, 340],
    "5": [318, 62, 342, 78, 360, 100],
    "6": [360, 100, 370, 150, 380, 200],
    "7": [380, 200, 392, 270, 396, 330],
    "8": [396, 330, 400, 410, 380, 480],
    "9": [380, 200, 420, 214, 455, 250],
    "9a": [418, 220, 430, 250, 432, 282],
    "10": [394, 300, 430, 318, 462, 355],
    "10a": [430, 326, 440, 352, 440, 384],
    "11": [360, 100, 420, 98, 470, 112],
    "12": [360, 100, 402, 128, 440, 172],
    "12a": [470, 112, 492, 160, 486, 215],
    "13": [470, 112, 530, 125, 560, 175],
    "12b": [513, 128, 532, 180, 524, 236],
    "14": [560, 175, 580, 230, 572, 290],
    "14a": [571, 220, 594, 234, 602, 262],
    "14b": [574, 260, 596, 276, 600, 306],
    "15": [572, 290, 540, 380, 460, 470],
  },
  width: (s) => (SCHEMATIC_MAJOR.has(s) ? 9 : 6),
  flip: new Set<SegId>(["1", "2", "3", "14", "16"]),
  tip: TIP,
  heart: "M250,70 C150,80 110,190 130,290 C150,390 260,470 330,488 C420,470 560,400 600,300 C630,210 590,110 480,92 C420,82 340,70 250,70 Z",
  patientLabels: [
    { x: 160, y: 215, text: "Right (RCA)" },
    { x: 405, y: 445, text: "Front (LAD)" },
    { x: 520, y: 100, text: "Side (LCx)" },
    { x: 352, y: 76, text: "Left main" },
  ],
};

/** Vessel calibre in the anatomic view, tapering from proximal to distal */
const ANATOMIC_WIDTH: Record<SegId, number> = {
  "1": 11, "2": 10, "3": 9, "4": 6, "16": 6, "16a": 4, "16b": 4, "16c": 4,
  "5": 12, "6": 11, "7": 9, "8": 7, "9": 6, "9a": 4.5, "10": 5.5, "10a": 4,
  "11": 10, "12": 6, "12a": 6, "12b": 5.5, "13": 8, "14": 6, "14a": 4.5, "14b": 4.5, "15": 6,
};

const ANATOMIC: Layout = {
  viewBox: "40 4 540 512",
  paths: {
    // Right coronary in the right AV groove, down to the crux
    "1": [255, 98, 205, 104, 172, 152],
    "2": [172, 152, 132, 230, 140, 310],
    "3": [140, 310, 158, 390, 230, 432],
    "4": [230, 432, 300, 462, 362, 484],
    "16": [230, 432, 282, 412, 334, 408],
    "16a": [262, 418, 266, 396, 274, 380],
    "16b": [292, 411, 298, 390, 308, 374],
    "16c": [320, 408, 330, 388, 342, 374],
    // Left main, then the LAD down the anterior interventricular groove to the apex
    "5": [300, 98, 318, 104, 334, 116],
    "6": [334, 116, 346, 162, 356, 206],
    "7": [356, 206, 372, 290, 390, 360],
    "8": [390, 360, 408, 430, 420, 490],
    "9": [356, 206, 402, 226, 442, 266],
    "9a": [400, 228, 420, 262, 425, 300],
    "10": [376, 292, 420, 312, 456, 352],
    "10a": [420, 320, 438, 352, 440, 388],
    // Circumflex round the left AV groove and down the left border
    "11": [334, 116, 392, 110, 442, 124],
    "12": [334, 116, 376, 142, 404, 186],
    "12a": [442, 124, 464, 172, 462, 228],
    "13": [442, 124, 494, 142, 516, 194],
    "12b": [480, 142, 502, 192, 497, 248],
    "14": [516, 194, 530, 252, 518, 314],
    "14a": [522, 240, 540, 262, 538, 298],
    "14b": [520, 284, 536, 308, 530, 342],
    "15": [518, 314, 502, 420, 446, 482],
  },
  width: (s) => ANATOMIC_WIDTH[s],
  flip: new Set<SegId>(["1", "2", "3", "4", "6", "7", "8", "10", "14", "16"]),
  tip: TIP,
  labelAt: { "14": [544, 214] },
  heart: "M178,104 C112,126 80,232 106,326 C134,420 300,472 440,510 C470,470 552,392 552,294 C552,198 508,118 434,100 C372,86 245,84 178,104 Z",
  patientLabels: [
    { x: 152, y: 256, text: "Right (RCA)" },
    { x: 372, y: 392, text: "Front (LAD)", anchor: "end" },
    { x: 470, y: 112, text: "Side (LCx)" },
    { x: 322, y: 150, text: "Left main", anchor: "end" },
  ],
};

const LAYOUTS: Record<DiagramLayout, Layout> = { anatomic: ANATOMIC, schematic: SCHEMATIC };
const DRAW_ORDER = Object.keys(ANATOMIC.paths) as SegId[];

const d = ([x1, y1, cx, cy, x2, y2]: Curve) => `M${x1},${y1} Q${cx},${cy} ${x2},${y2}`;
function at([x1, y1, cx, cy, x2, y2]: Curve, t: number) {
  const u = 1 - t;
  const x = u * u * x1 + 2 * u * t * cx + t * t * x2, y = u * u * y1 + 2 * u * t * cy + t * t * y2;
  const dx = 2 * u * (cx - x1) + 2 * t * (x2 - cx), dy = 2 * u * (cy - y1) + 2 * t * (y2 - cy);
  const len = Math.hypot(dx, dy) || 1;
  return { x, y, nx: -dy / len, ny: dx / len };
}

/** Lesion colour by diameter stenosis. On the navy diagram an occlusion is drawn white. */
export function severityColour(s: Severity, onDark = false) {
  if (s === 100) return onDark ? "#f8fafc" : "#111827";
  if (s >= 90) return "#dc2626";
  if (s >= 70) return "#ea580c";
  if (s >= 50) return "#f59e0b";
  return "#fcd34d";
}

export interface SegmentMark {
  severity: Severity;
}

interface Props {
  dominance: Dominance;
  /** Worst lesion on each segment */
  marks: Partial<Record<SegId, SegmentMark>>;
  diffuse?: SegId[];
  /** Segments of the lesion being edited */
  active?: SegId[];
  onSegment?: (id: SegId) => void;
  /** "clinician" shows segment numbers on navy; "patient" is light, for print, with plain vessel names */
  variant?: "clinician" | "patient";
  layout?: DiagramLayout;
  className?: string;
}

export const CoronaryDiagram = forwardRef<SVGSVGElement, Props>(function CoronaryDiagram(
  { dominance, marks, diffuse = [], active = [], onSegment, variant = "clinician", layout = "anatomic", className },
  ref,
) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const L = LAYOUTS[layout];
  const anatomic = layout === "anatomic";
  const patient = variant === "patient";
  const segs = DRAW_ORDER.filter((s) => segmentExists(s, dominance));
  const activeSet = new Set(active), diffuseSet = new Set(diffuse);
  const w = L.width;

  // Clinician view sits on the site's navy; the patient view stays light so it prints well
  const t = patient
    ? { heartIn: "#fff1f1", heartOut: "#f8d4d4", heartLine: "#efb4b4", gap: "#fbe3e3", great: "#fbe7e7", greatLine: "#efb4b4", greatText: "#9a5b5b", vessel: "#c0392b", core: "#e07b6f", vesselOpacity: 0.75 }
    : { heartIn: "#1b2b6e", heartOut: "#0c1640", heartLine: "#2f47b8", gap: "#132056", great: "#16276b", greatLine: "#4f68cd", greatText: "#adbaea", vessel: "#7d92dd", core: "#c9d4f5", vesselOpacity: 1 };

  const gradId = `heart-${uid}`, glowId = `glow-${uid}`;

  return (
    <svg ref={ref} viewBox={L.viewBox} className={className} role="group" aria-label="Coronary tree diagram" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id={gradId} cx="45%" cy="40%" r="70%">
          <stop offset="0%" stopColor={t.heartIn} />
          <stop offset="100%" stopColor={t.heartOut} />
        </radialGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>

      {/* Great vessels behind the heart (anatomic view) */}
      {anatomic && (
        <g>
          <path d="M346,112 C344,76 362,42 398,22 L420,42 C392,58 380,84 380,116 Z" fill={t.great} stroke={t.greatLine} strokeWidth="1.5" opacity="0.8" />
          <path d="M250,104 L250,10 Q277,2 304,10 L304,104 Z" fill={t.great} stroke={t.greatLine} strokeWidth="1.5" />
          <text x="277" y="48" textAnchor="middle" fontSize="11" fill={t.greatText} fontFamily="inherit">
            Aorta
          </text>
          <text x="404" y="64" textAnchor="middle" fontSize="9" fill={t.greatText} fontFamily="inherit" transform="rotate(-38 404 64)">
            Pulm. trunk
          </text>
        </g>
      )}

      {/* Heart */}
      <path d={L.heart} fill={`url(#${gradId})`} stroke={t.heartLine} strokeWidth="2" />
      {anatomic ? (
        <ellipse cx="277" cy="100" rx="32" ry="11" fill={t.great} stroke={t.greatLine} strokeWidth="1.5" />
      ) : (
        <>
          <ellipse cx="290" cy="52" rx="44" ry="16" fill={t.great} stroke={t.greatLine} strokeWidth="2" />
          <text x="290" y="56" textAnchor="middle" fontSize="11" fill={t.greatText} fontFamily="inherit">
            Aorta
          </text>
        </>
      )}

      {/* Vessels: dark outline, body and a light core, so they read as tubes */}
      {segs.map((s) => (
        <path key={`o${s}`} d={d(L.paths[s])} fill="none" stroke={patient ? "#f3c1c1" : "#070d26"} strokeOpacity="0.7" strokeWidth={w(s) + 3} strokeLinecap="round" />
      ))}
      {segs.map((s) => (
        <path key={`v${s}`} d={d(L.paths[s])} fill="none" stroke={t.vessel} strokeOpacity={t.vesselOpacity} strokeWidth={w(s)} strokeLinecap="round" />
      ))}
      {anatomic &&
        segs.map((s) => (
          <path key={`c${s}`} d={d(L.paths[s])} fill="none" stroke={t.core} strokeOpacity="0.55" strokeWidth={Math.max(1.2, w(s) * 0.28)} strokeLinecap="round" />
        ))}

      {/* Diffuse disease: the vessel is broken into short dashes */}
      {segs
        .filter((s) => diffuseSet.has(s))
        .map((s) => (
          <path key={`f${s}`} d={d(L.paths[s])} fill="none" stroke={t.gap} strokeWidth={w(s) + 2} strokeDasharray="3 4" />
        ))}

      {/* Lesions: a soft glow and the segment in the colour of its worst lesion; an occlusion gets a break */}
      {segs.map((s) => {
        const m = marks[s];
        if (!m) return null;
        const c = L.paths[s], mid = at(c, 0.5), col = severityColour(m.severity, !patient);
        return (
          <g key={`l${s}`}>
            {!patient && <path d={d(c)} fill="none" stroke={col} strokeOpacity="0.55" strokeWidth={w(s) + 10} strokeLinecap="round" filter={`url(#${glowId})`} />}
            <path d={d(c)} fill="none" stroke={col} strokeWidth={w(s) + 1} strokeLinecap="round" />
            {m.severity === 100 && (
              <line x1={mid.x - mid.ny * 9} y1={mid.y + mid.nx * 9} x2={mid.x + mid.ny * 9} y2={mid.y - mid.nx * 9} stroke={t.gap} strokeWidth="6" />
            )}
          </g>
        );
      })}

      {/* Lesion being edited */}
      {segs
        .filter((s) => activeSet.has(s))
        .map((s) => (
          <path key={`a${s}`} d={d(L.paths[s])} fill="none" stroke="#f5b301" strokeOpacity="0.5" strokeWidth={w(s) + 12} strokeLinecap="round" />
        ))}

      {/* Segment numbers */}
      {!patient &&
        segs.map((s) => {
          let x: number, y: number;
          const fixed = L.labelAt?.[s];
          if (fixed) [x, y] = fixed;
          else if (L.tip.has(s)) {
            const e = at(L.paths[s], 1);
            x = e.x + e.ny * 13;
            y = e.y - e.nx * 13;
          } else {
            const p = at(L.paths[s], 0.5), off = w(s) / 2 + 12, flip = L.flip.has(s) ? 1 : -1;
            x = p.x + p.nx * off * flip;
            y = p.y + p.ny * off * flip;
          }
          const on = activeSet.has(s);
          return (
            <g key={`n${s}`} pointerEvents="none">
              <circle cx={x} cy={y} r={s.length > 2 ? 11 : 9} fill={on ? "#f5b301" : "#0a1233"} stroke={on ? "#f5c542" : "#4f68cd"} strokeWidth="1.5" />
              <text x={x} y={y + 3.5} textAnchor="middle" fontSize="10" fontWeight="600" fill={on ? "#0a1233" : "#eef1fb"} fontFamily="inherit">
                {s}
              </text>
            </g>
          );
        })}

      {/* Plain vessel names */}
      {patient && (
        <g fontSize="13" fontWeight="600" fill="#7f1d1d" fontFamily="inherit">
          {L.patientLabels.map((l) => (
            <text key={l.text} x={l.x} y={l.y} textAnchor={l.anchor ?? "start"}>
              {l.text}
            </text>
          ))}
        </g>
      )}

      {/* Wide invisible hit areas, drawn last so they catch the taps */}
      {onSegment &&
        segs.map((s) => (
          <path
            key={`h${s}`}
            d={d(L.paths[s])}
            fill="none"
            stroke="transparent"
            strokeWidth="22"
            strokeLinecap="round"
            className="cursor-pointer outline-none focus-visible:stroke-gold-300/50"
            role="button"
            tabIndex={0}
            aria-label={`Segment ${s}, ${segById(s).name}`}
            aria-pressed={activeSet.has(s)}
            onClick={() => onSegment(s)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSegment(s);
              }
            }}
          >
            <title>{`${s}: ${segById(s).name}`}</title>
          </path>
        ))}
    </svg>
  );
});
