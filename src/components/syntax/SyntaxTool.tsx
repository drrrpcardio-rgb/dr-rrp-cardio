"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ClipboardCopy, FileText, FlaskConical, HeartPulse, ListChecks, Plus, Printer, RotateCcw, Sigma, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/ui/Logo";
import {
  EMPTY_CASE,
  PATIENT_VESSEL,
  SEVERITIES,
  VESSEL_ORDER,
  bifurcationType,
  buildReport,
  fmtScore,
  impression,
  lesionFeatures,
  lesionVessel,
  newLesion,
  plainSeverity,
  scoreCase,
  segById,
  segmentScored,
  severityLabel,
  sortSegments,
  type CaseFile,
  type Lesion,
  type Medina,
  type SegId,
  type Severity,
  type SideBranch,
} from "@/lib/syntax-score";
import { CoronaryDiagram, severityColour, type DiagramLayout, type SegmentMark } from "./CoronaryDiagram";
import { Coronary3D } from "./Coronary3D";

type DiagramView = "3d" | DiagramLayout;
const NO_SEGMENTS: SegId[] = [];

const STORE_KEY = "rrp-syntax-case";
const VIEW_KEY = "rrp-syntax-view";
type Tab = "findings" | "score" | "report" | "patient";
type Mode = "lesion" | "diffuse";

const TABS: { id: Tab; label: string; icon: typeof ListChecks }[] = [
  { id: "findings", label: "Findings", icon: ListChecks },
  { id: "score", label: "Score", icon: Sigma },
  { id: "report", label: "Report", icon: FileText },
  { id: "patient", label: "For the patient", icon: HeartPulse },
];

const TERTILE_STYLE = {
  low: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  intermediate: "bg-amber-50 text-amber-800 ring-amber-200",
  high: "bg-red-50 text-red-800 ring-red-200",
};

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ESC[ch]);
const uid = () => Math.random().toString(36).slice(2, 9);

function loadCase(): CaseFile {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return EMPTY_CASE;
    const c = JSON.parse(raw) as Partial<CaseFile>;
    return {
      ...EMPTY_CASE,
      ...c,
      patient: { ...EMPTY_CASE.patient, ...c.patient },
      procedure: { ...EMPTY_CASE.procedure, ...c.procedure },
      lesions: (c.lesions ?? []).map((l) => ({ ...newLesion(l.id ?? uid()), ...l })),
    };
  } catch {
    return EMPTY_CASE;
  }
}

/** The worked example: LM bifurcation, long proximal–mid LAD lesion, chronic RCA occlusion */
function exampleCase(): CaseFile {
  return {
    patient: { name: "Example patient", age: "62", sex: "M", id: "", date: new Date().toISOString().slice(0, 10), indication: "Exertional angina, TMT positive" },
    procedure: { access: "Right radial", catheters: "TIG 5F", lvef: "50", notes: "" },
    dominance: "right",
    lesions: [
      { ...newLesion(uid(), ["5"]), severity: 50, medina: [1, 1, 1], heavyCalcification: true },
      { ...newLesion(uid(), ["6", "7"]), severity: 90, lengthOver20: true },
      {
        ...newLesion(uid(), ["2"]),
        severity: 100,
        occlusion: { over3Months: true, bluntStump: true, bridging: false, nonVisibleSegments: 0, sideBranch: "none" },
      },
    ],
    diffuse: ["13"],
  };
}

export function SyntaxTool() {
  const [c, setC] = useState<CaseFile>(EMPTY_CASE);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("findings");
  const [mode, setMode] = useState<Mode>("lesion");
  const [layout, setLayout] = useState<DiagramView>("3d");
  const [reportEdit, setReportEdit] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);
  const patientSvg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage after hydration
    setC(loadCase());
    setReady(true);
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      if (saved === "schematic" || saved === "anatomic") setLayout(saved);
    } catch {}
  }, []);
  // Save only once the stored case has been read back, so the empty first render never overwrites it
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(c));
    } catch {}
  }, [c, ready]);

  const score = useMemo(() => scoreCase(c.lesions, c.diffuse, c.dominance), [c.lesions, c.diffuse, c.dominance]);
  const autoReport = useMemo(() => buildReport(c), [c]);
  const active = c.lesions.find((l) => l.id === activeId) ?? null;

  // Worst lesion on each segment, for the diagram colours
  const marks = useMemo(() => {
    const m: Partial<Record<SegId, SegmentMark & { span: number }>> = {};
    for (const l of c.lesions) for (const s of l.segments) if (!m[s] || m[s]!.severity < l.severity) m[s] = { severity: l.severity, span: l.segments.length };
    return m;
  }, [c.lesions]);

  const update = (fn: (c: CaseFile) => CaseFile) => setC(fn);
  const patchLesion = (id: string, p: Partial<Lesion>) => update((c) => ({ ...c, lesions: c.lesions.map((l) => (l.id === id ? { ...l, ...p } : l)) }));
  const removeLesion = (id: string) => {
    update((c) => ({ ...c, lesions: c.lesions.filter((l) => l.id !== id) }));
    if (activeId === id) setActiveId(null);
  };
  const addLesion = (segs: SegId[] = []) => {
    const l = newLesion(uid(), segs);
    update((c) => ({ ...c, lesions: [...c.lesions, l] }));
    setActiveId(l.id);
    setMode("lesion");
    setTab("findings");
  };

  const onSegment = (s: SegId) => {
    if (mode === "diffuse") {
      update((c) => ({ ...c, diffuse: c.diffuse.includes(s) ? c.diffuse.filter((x) => x !== s) : [...c.diffuse, s] }));
      return;
    }
    setTab("findings");
    if (active) {
      patchLesion(active.id, { segments: active.segments.includes(s) ? active.segments.filter((x) => x !== s) : sortSegments([...active.segments, s]) });
      return;
    }
    const existing = c.lesions.find((l) => l.segments.includes(s));
    if (existing) setActiveId(existing.id);
    else addLesion([s]);
  };

  const chooseLayout = (v: DiagramView) => {
    setLayout(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  };
  const setDominance = (dominance: CaseFile["dominance"]) => update((c) => ({ ...c, dominance }));
  const newCase = () => {
    if (c.lesions.length && !window.confirm("Start a new case? The current findings and patient details will be cleared.")) return;
    setC({ ...EMPTY_CASE, patient: { ...EMPTY_CASE.patient, date: new Date().toISOString().slice(0, 10) } });
    setActiveId(null);
    setReportEdit(null);
  };
  const loadExample = () => {
    if (c.lesions.length && !window.confirm("Replace the current case with the worked example?")) return;
    setC(exampleCase());
    setActiveId(null);
    setReportEdit(null);
  };

  const reportText = reportEdit ?? autoReport;
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };
  const printDoc = (title: string, body: string) => {
    const w = window.open("", "_blank", "width=760,height=960");
    if (!w) return;
    w.document.write(
      `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:14px/1.55 system-ui,sans-serif;margin:32px;color:#0e1320}h1{font-size:20px;margin:0 0 6px;color:#16276b}h2{font-size:15px;margin:18px 0 4px;color:#1e3a8a}pre{font:13px/1.6 ui-monospace,Consolas,monospace;white-space:pre-wrap}svg{width:100%;max-width:440px;display:block;margin:8px auto}ul{padding-left:18px}.foot{margin-top:28px;font-size:11px;color:#565d72;border-top:1px solid #e6e8ef;padding-top:8px}</style>${body}<p class="foot">RRP Cardio SYNTAX Score. The score is calculated from the findings entered by the doctor.</p>`,
    );
    w.document.close();
    w.focus();
    w.print();
  };

  const scoredCount = score.lesions.filter((l) => l.scored).length;
  const btn = "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-royal-500";
  const input = "w-full rounded-xl border border-mist-200 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-royal-400";

  return (
    <div className="space-y-5">
      {/* Case bar */}
      <div className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3 overflow-hidden rounded-3xl bg-royal-950 px-4 py-3.5 text-white shadow-lg sm:px-6">
        <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative flex flex-wrap items-center gap-x-5 gap-y-2">
          <Logo light />
          <span className="hidden h-9 w-px bg-white/15 sm:block" aria-hidden="true" />
          <p className="leading-tight">
            <span className="block font-heading text-lg font-semibold">
              RRP Cardio <span className="text-gold-400">SYNTAX Score</span>
            </span>
            <span className="block text-xs text-royal-200">
              {c.patient.name.trim() || "Unnamed case"} · saved in this browser only
            </span>
          </p>
        </div>
        <div className="relative flex flex-wrap gap-2">
          <button type="button" onClick={loadExample} className={cn(btn, "border-gold-400 bg-gold-400 font-semibold text-royal-950 hover:bg-gold-300")}>
            <FlaskConical className="size-3.5" aria-hidden="true" /> Worked example
          </button>
          <button type="button" onClick={newCase} className={cn(btn, "border-white/30 text-white hover:bg-white/10")}>
            <RotateCcw className="size-3.5" aria-hidden="true" /> New case
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Diagram */}
        <section className="relative min-w-0 overflow-hidden rounded-3xl bg-royal-950 p-4 text-white shadow-lg sm:p-5 lg:self-start">
          <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 opacity-40" />
          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-xl border border-white/10 bg-white/5 p-1" role="group" aria-label="What a tap on the diagram does">
              {(
                [
                  ["lesion", "Mark lesions"],
                  ["diffuse", "Diffuse / small vessel"],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  onClick={() => {
                    setMode(m);
                    if (m === "diffuse") setActiveId(null);
                  }}
                  className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors", mode === m ? "bg-gold-400 text-royal-950 shadow-sm" : "text-royal-100 hover:text-white")}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-royal-100">
              Dominance
              <select
                value={c.dominance}
                onChange={(e) => setDominance(e.target.value as CaseFile["dominance"])}
                className="rounded-lg border border-white/20 bg-royal-900 px-2 py-1.5 text-xs text-white outline-none focus:border-gold-400"
              >
                <option value="right">Right</option>
                <option value="left">Left</option>
              </select>
            </label>
          </div>

          <div className="relative mt-2">
            <div className="mb-1 ml-auto flex w-fit rounded-lg border border-white/10 bg-royal-950/80 p-0.5 backdrop-blur sm:absolute sm:top-0 sm:right-0 sm:z-10 sm:mb-0" role="group" aria-label="Diagram style">
              {(
                [
                  ["3d", "3D"],
                  ["anatomic", "Anatomic"],
                  ["schematic", "Schematic"],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={layout === v}
                  onClick={() => chooseLayout(v)}
                  className={cn("rounded-md px-2 py-1 text-[11px] font-semibold transition-colors", layout === v ? "bg-white/15 text-gold-300" : "text-royal-200 hover:text-white")}
                >
                  {label}
                </button>
              ))}
            </div>
            {layout === "3d" ? (
              <Coronary3D
                dominance={c.dominance}
                marks={marks}
                diffuse={c.diffuse}
                active={active?.segments ?? NO_SEGMENTS}
                onSegment={onSegment}
                onUnavailable={() => setLayout("anatomic")}
              />
            ) : (
              <CoronaryDiagram
                dominance={c.dominance}
                marks={marks}
                diffuse={c.diffuse}
                active={active?.segments}
                onSegment={onSegment}
                layout={layout}
                className="mx-auto w-full max-w-[560px] select-none"
              />
            )}
          </div>

          <p className="relative min-h-10 text-center text-xs text-royal-200">
            {mode === "diffuse"
              ? "Tap each diffusely diseased or small-calibre segment (+1 point each). Tap again to clear."
              : active
                ? "Tap more segments to extend this lesion, or tap one to remove it. Fill in the details on the right."
                : "Tap a segment to add a lesion there, or tap a coloured segment to edit its lesion."}
          </p>

          <div className="relative mt-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/40 bg-white/5 px-4 py-3">
            <p className="flex items-baseline gap-2">
              <span className="text-xs font-semibold uppercase tracking-widest text-gold-300">SYNTAX I</span>
              <span className="font-heading text-3xl font-semibold tabular-nums text-gold-400">{fmtScore(score.total)}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium ring-1", TERTILE_STYLE[score.tertile])}>{score.tertile}</span>
            </p>
            <p className="text-xs text-royal-200">
              {scoredCount} scored lesion{scoredCount === 1 ? "" : "s"}
              {score.diffuse.points ? ` · ${score.diffuse.points} diffuse` : ""}
            </p>
          </div>
          <Legend />
        </section>

        {/* Panels */}
        <section className="min-w-0">
          <div role="tablist" aria-label="Case steps" className="grid grid-cols-4 gap-1 rounded-2xl bg-royal-950 p-1 shadow-lg">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold transition-colors sm:flex-row sm:justify-center sm:text-xs",
                  tab === id ? "bg-gold-400 text-royal-950" : "text-royal-100 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-4" role="tabpanel">
            {tab === "findings" && (
              <>
                {active ? (
                  <LesionEditor
                    key={active.id}
                    lesion={active}
                    index={c.lesions.indexOf(active) + 1}
                    points={score.lesions.find((l) => l.lesion.id === active.id)?.total ?? 0}
                    dominance={c.dominance}
                    onChange={(p) => patchLesion(active.id, p)}
                    onDelete={() => removeLesion(active.id)}
                    onDone={() => setActiveId(null)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => addLesion()}
                    className="flex w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-royal-200 bg-white px-4 py-5 text-sm font-semibold text-royal-800 hover:border-royal-400 hover:bg-royal-50"
                  >
                    <Plus className="size-4" aria-hidden="true" /> Add a lesion
                  </button>
                )}

                <div className="rounded-3xl border border-royal-100 bg-white p-4 shadow-sm sm:p-5">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-royal-700">Lesions ({c.lesions.length})</h3>
                  {c.lesions.length ? (
                    <ul className="mt-3 space-y-2">
                      {c.lesions.map((l, i) => {
                        const s = score.lesions[i];
                        return (
                          <li key={l.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveId(l.id === activeId ? null : l.id);
                                setMode("lesion");
                              }}
                              className={cn(
                                "flex w-full items-start gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors",
                                l.id === activeId ? "border-gold-400 bg-gold-50" : "border-mist-200 hover:border-royal-300",
                              )}
                            >
                              <span className="mt-1 size-3 shrink-0 rounded-full" style={{ background: severityColour(l.severity) }} aria-hidden="true" />
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-royal-950">
                                  {i + 1}. {l.segments.length ? sortSegments(l.segments).map((x) => segById(x).short).join(" → ") : "No segment yet"} · {severityLabel(l.severity)}
                                </span>
                                <span className="block truncate text-xs text-mist-700">{lesionFeatures(l).join(", ") || "No adverse features"}</span>
                              </span>
                              <span className="shrink-0 text-sm font-semibold tabular-nums text-royal-900">{s?.scored ? fmtScore(s.total) : "–"}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-mist-700">No lesions yet. Tap a segment on the diagram, or load the worked example.</p>
                  )}
                  {c.diffuse.length > 0 && (
                    <p className="mt-3 rounded-xl bg-royal-50 px-3 py-2 text-xs text-royal-900">
                      Diffuse / small vessel: {sortSegments(c.diffuse).filter((s) => segmentScored(s, c.dominance)).map((s) => segById(s).short).join(", ")} (+{score.diffuse.points})
                    </p>
                  )}
                </div>
              </>
            )}

            {tab === "score" && (
              <div className="rounded-3xl border border-royal-100 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-gold-600">SYNTAX score I</p>
                    <p className="mt-1 font-heading text-5xl font-semibold tabular-nums text-royal-950">{fmtScore(score.total)}</p>
                  </div>
                  <span className={cn("rounded-full px-3 py-1 text-sm font-semibold ring-1", TERTILE_STYLE[score.tertile])}>
                    {score.tertile === "low" ? "Low (0–22)" : score.tertile === "intermediate" ? "Intermediate (23–32)" : "High (≥ 33)"}
                  </span>
                </div>
                <div className="mt-5 space-y-4">
                  {score.lesions.map((s, i) => (
                    <div key={s.lesion.id}>
                      <p className="flex justify-between text-sm font-semibold text-royal-950">
                        <span>
                          Lesion {i + 1}: {s.lesion.segments.length ? sortSegments(s.lesion.segments).map((x) => segById(x).short).join(" → ") : "no segment"} ({severityLabel(s.lesion.severity)})
                        </span>
                        <span className="tabular-nums">{fmtScore(s.total)}</span>
                      </p>
                      {s.scored ? (
                        <ul className="mt-1 space-y-0.5 text-xs text-ink-soft">
                          {s.items.map((it, j) => (
                            <li key={j} className="flex justify-between gap-3">
                              <span>{it.label}</span>
                              <span className="tabular-nums">+{fmtScore(it.points)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-xs text-mist-700">Not scored: {s.lesion.severity < 50
                            ? "under 50% diameter stenosis"
                            : s.lesion.segments.length
                              ? "non-dominant segments carry no weight in this dominance"
                              : "no segment chosen yet"}.</p>
                      )}
                    </div>
                  ))}
                  {score.diffuse.points > 0 && (
                    <p className="flex justify-between text-sm font-semibold text-royal-950">
                      <span>
                        Diffuse disease / small vessels: segment{score.diffuse.segments.length > 1 ? "s" : ""} {score.diffuse.segments.join(", ")}
                      </span>
                      <span className="tabular-nums">{score.diffuse.points}</span>
                    </p>
                  )}
                  {!c.lesions.length && <p className="text-sm text-mist-700">Mark lesions on the diagram to build the score.</p>}
                </div>
                <div className="mt-6 rounded-2xl bg-mist-50 p-4 text-xs leading-relaxed text-ink-soft">
                  <p className="font-semibold text-royal-900">How the score is built</p>
                  <p className="mt-1">
                    Each lesion of ≥ 50% in a vessel ≥ 1.5 mm scores its segment weights × 2, or × 5 if totally occluded, plus points for adverse features.
                    Diffuse disease adds 1 per segment. Lesions within 3 reference diameters of each other count as one lesion. Weights change with
                    dominance; score co-dominant systems as right dominant.
                  </p>
                  <p className="mt-2">Source: Sianos G, et al. EuroIntervention 2005;1:219–227.</p>
                </div>
              </div>
            )}

            {tab === "report" && (
              <>
                <CaseForm c={c} update={update} input={input} />
                <div className="rounded-3xl border-2 border-gold-300 bg-gold-50 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-widest text-royal-800">Draft report {reportEdit !== null && "· edited"}</h3>
                    <div className="flex flex-wrap gap-2">
                      {reportEdit !== null && (
                        <button type="button" onClick={() => setReportEdit(null)} className={cn(btn, "border-royal-200 bg-white text-royal-800 hover:bg-royal-50")}>
                          <RotateCcw className="size-3.5" aria-hidden="true" /> Rebuild from findings
                        </button>
                      )}
                      <button type="button" onClick={() => copy(reportText)} className={cn(btn, "border-royal-200 bg-white text-royal-800 hover:bg-royal-50")}>
                        <ClipboardCopy className="size-3.5" aria-hidden="true" /> {copied ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={() => printDoc("Coronary angiogram report", `<pre>${esc(reportText)}</pre>`)}
                        className={cn(btn, "border-royal-200 bg-white text-royal-800 hover:bg-royal-50")}
                      >
                        <Printer className="size-3.5" aria-hidden="true" /> Print
                      </button>
                    </div>
                  </div>
                  <textarea
                    value={reportText}
                    onChange={(e) => setReportEdit(e.target.value)}
                    rows={Math.min(30, reportText.split("\n").length + 2)}
                    spellCheck
                    aria-label="Draft report"
                    className="mt-3 w-full rounded-2xl border border-gold-200 bg-white p-3 font-mono text-[13px] leading-relaxed text-ink outline-none focus:border-royal-400"
                  />
                  <p className="mt-2 text-xs text-ink-soft">
                    Review and edit before signing. Edits here are kept until you rebuild; changing the findings does not overwrite them.
                  </p>
                </div>
              </>
            )}

            {tab === "patient" && (
              <PatientView
                c={c}
                svgRef={patientSvg}
                marks={marks}
                onNotes={(notes) => update((c) => ({ ...c, procedure: { ...c.procedure, notes } }))}
                onPrint={(html) => printDoc("Your angiogram result", html)}
                btn={btn}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Legend() {
  const items: [string, string][] = [
    ["<50%", severityColour(30)],
    ["50–69%", severityColour(50)],
    ["70–89%", severityColour(70)],
    ["90–99%", severityColour(90)],
    ["Occluded", severityColour(100, true)],
  ];
  return (
    <ul className="relative mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-royal-200">
      {items.map(([l, col]) => (
        <li key={l} className="flex items-center gap-1.5">
          <span className="h-1.5 w-4 rounded-full" style={{ background: col }} aria-hidden="true" /> {l}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <svg width="16" height="6" aria-hidden="true">
          <line x1="0" y1="3" x2="16" y2="3" stroke="#7d92dd" strokeWidth="4" strokeDasharray="4 2.5" />
        </svg>{" "}
        Diffuse
      </li>
    </ul>
  );
}

/* ---------------------------------------------------------------- lesion editor */

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-royal-500",
        on ? "border-royal-700 bg-royal-700 text-white" : "border-mist-200 bg-white text-royal-800 hover:border-royal-300",
      )}
    >
      {children}
    </button>
  );
}

function LesionEditor({
  lesion: l,
  index,
  points,
  dominance,
  onChange,
  onDelete,
  onDone,
}: {
  lesion: Lesion;
  index: number;
  points: number;
  dominance: CaseFile["dominance"];
  onChange: (p: Partial<Lesion>) => void;
  onDelete: () => void;
  onDone: () => void;
}) {
  const to = l.severity === 100;
  const medina: Medina = l.medina ?? [0, 0, 0];
  const setMedina = (i: number) => {
    const m = [...medina] as Medina;
    m[i] = m[i] ? 0 : 1;
    onChange({ medina: m.some(Boolean) ? m : null });
  };
  const bif = l.medina ? bifurcationType(l.medina) : null;
  const o = l.occlusion;
  const setO = (p: Partial<typeof o>) => onChange({ occlusion: { ...o, ...p } });
  const missing = l.segments.filter((s) => !segmentScored(s, dominance));
  const h = "text-xs font-semibold uppercase tracking-widest text-royal-700";

  return (
    <div className="rounded-3xl border-2 border-gold-300 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gold-600">Lesion {index}</p>
          <p className="mt-0.5 text-sm text-ink-soft">
            {l.segments.length ? (
              sortSegments(l.segments).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChange({ segments: l.segments.filter((x) => x !== s) })}
                  className="mr-1.5 mb-1 inline-flex items-center gap-1 rounded-full bg-royal-50 px-2 py-0.5 text-xs font-medium text-royal-900 ring-1 ring-royal-200 hover:bg-red-50 hover:text-red-800"
                  aria-label={`Remove segment ${s} from this lesion`}
                >
                  {s} · {segById(s).short} <X className="size-3" aria-hidden="true" />
                </button>
              ))
            ) : (
              <span className="text-mist-700">Tap the diagram to choose the segment(s).</span>
            )}
          </p>
          {missing.length > 0 && (
            <p className="text-xs text-amber-700">
              Segment {missing.join(", ")} {missing.length > 1 ? "carry" : "carries"} no weight in {dominance} dominance and {missing.length > 1 ? "are" : "is"} not scored.
            </p>
          )}
        </div>
        <p className="shrink-0 text-right">
          <span className="block font-heading text-2xl font-semibold tabular-nums text-royal-950">{fmtScore(points)}</span>
          <span className="text-[11px] text-mist-600">points</span>
        </p>
      </div>

      <p className={cn(h, "mt-4")}>Diameter stenosis</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {SEVERITIES.map((s) => (
          <Toggle key={s} on={l.severity === s} onClick={() => onChange({ severity: s as Severity })}>
            {s === 30 ? "<50" : s === 100 ? "100 (TO)" : s}
          </Toggle>
        ))}
      </div>
      {l.severity < 50 && <p className="mt-1.5 text-xs text-mist-700">Reported, but not scored: SYNTAX counts lesions of 50% or more.</p>}

      {to && (
        <div className="mt-4 rounded-2xl bg-mist-50 p-3">
          <p className={h}>Total occlusion</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Toggle on={o.over3Months} onClick={() => setO({ over3Months: !o.over3Months })}>
              &gt; 3 months or unknown
            </Toggle>
            <Toggle on={o.bluntStump} onClick={() => setO({ bluntStump: !o.bluntStump })}>
              Blunt stump
            </Toggle>
            <Toggle on={o.bridging} onClick={() => setO({ bridging: !o.bridging })}>
              Bridging collaterals
            </Toggle>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-royal-900">
              Segments not visible beyond the occlusion
              <select
                value={o.nonVisibleSegments}
                onChange={(e) => setO({ nonVisibleSegments: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-mist-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-royal-400"
              >
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? "None" : n}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-royal-900">
              Side branch at the occlusion
              <select
                value={o.sideBranch}
                onChange={(e) => setO({ sideBranch: e.target.value as SideBranch })}
                className="mt-1 w-full rounded-lg border border-mist-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-royal-400"
              >
                <option value="none">No</option>
                <option value="small">Yes, &lt; 1.5 mm</option>
                <option value="large">Yes, ≥ 1.5 mm</option>
                <option value="both">Yes, both</option>
              </select>
            </label>
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className={h}>Bifurcation (Medina)</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["Main prox", "Main distal", "Side branch"].map((lab, i) => (
              <Toggle key={lab} on={medina[i] === 1} onClick={() => setMedina(i)}>
                {lab}
              </Toggle>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-mist-700">
            {bif ? `Medina ${medina.join(",")}: type ${bif} (+${"ABC".includes(bif) ? 1 : 2})` : "Tick the diseased limbs if the lesion is at a bifurcation."}
          </p>
          {bif && (
            <div className="mt-2">
              <Toggle on={l.angulationUnder70} onClick={() => onChange({ angulationUnder70: !l.angulationUnder70 })}>
                Angle &lt; 70°
              </Toggle>
            </div>
          )}
        </div>
        <label className="block">
          <span className={h}>Trifurcation</span>
          <select
            value={l.trifurcation}
            onChange={(e) => onChange({ trifurcation: Number(e.target.value) as Lesion["trifurcation"] })}
            className="mt-2 w-full rounded-lg border border-mist-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-royal-400"
          >
            <option value={0}>Not a trifurcation</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} diseased segment{n > 1 ? "s" : ""} (+{n + 2})
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className={cn(h, "mt-4")}>Other features</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Toggle on={l.aortoOstial} onClick={() => onChange({ aortoOstial: !l.aortoOstial })}>
          Aorto-ostial +1
        </Toggle>
        <Toggle on={l.severeTortuosity} onClick={() => onChange({ severeTortuosity: !l.severeTortuosity })}>
          Severe tortuosity +2
        </Toggle>
        <Toggle on={l.lengthOver20} onClick={() => onChange({ lengthOver20: !l.lengthOver20 })}>
          Length &gt; 20 mm +1
        </Toggle>
        <Toggle on={l.heavyCalcification} onClick={() => onChange({ heavyCalcification: !l.heavyCalcification })}>
          Heavy calcification +2
        </Toggle>
        <Toggle on={l.thrombus} onClick={() => onChange({ thrombus: !l.thrombus })}>
          Thrombus +1
        </Toggle>
      </div>

      <label className="mt-4 block">
        <span className={h}>Note for the report</span>
        <input
          value={l.note}
          onChange={(e) => onChange({ note: e.target.value })}
          placeholder="e.g. TIMI 2 flow, eccentric plaque"
          className="mt-2 w-full rounded-xl border border-mist-200 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-royal-400"
        />
      </label>

      <div className="mt-5 flex justify-between gap-2">
        <button type="button" onClick={onDelete} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50">
          <Trash2 className="size-3.5" aria-hidden="true" /> Delete lesion
        </button>
        <button type="button" onClick={onDone} className="rounded-xl bg-royal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-royal-900">
          Done
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- case details */

function CaseForm({ c, update, input }: { c: CaseFile; update: (fn: (c: CaseFile) => CaseFile) => void; input: string }) {
  const setP = (k: keyof CaseFile["patient"], v: string) => update((c) => ({ ...c, patient: { ...c.patient, [k]: v } }));
  const setR = (k: keyof CaseFile["procedure"], v: string) => update((c) => ({ ...c, procedure: { ...c.procedure, [k]: v } }));
  const lab = "mb-1 block text-xs font-medium text-royal-900";
  return (
    <details className="group rounded-3xl border border-royal-100 bg-white p-4 shadow-sm sm:p-5" open={!c.patient.name}>
      <summary className="cursor-pointer text-xs font-semibold uppercase tracking-widest text-royal-700">Patient and procedure details</summary>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="col-span-2">
          <span className={lab}>Name</span>
          <input value={c.patient.name} onChange={(e) => setP("name", e.target.value)} className={input} autoComplete="off" />
        </label>
        <label>
          <span className={lab}>Age</span>
          <input value={c.patient.age} onChange={(e) => setP("age", e.target.value)} inputMode="numeric" className={input} />
        </label>
        <label>
          <span className={lab}>Sex</span>
          <select value={c.patient.sex} onChange={(e) => setP("sex", e.target.value)} className={input}>
            <option value="">—</option>
            <option value="M">Male</option>
            <option value="F">Female</option>
          </select>
        </label>
        <label className="col-span-1 sm:col-span-2">
          <span className={lab}>Hospital ID</span>
          <input value={c.patient.id} onChange={(e) => setP("id", e.target.value)} className={input} autoComplete="off" />
        </label>
        <label className="col-span-1 sm:col-span-2">
          <span className={lab}>Date</span>
          <input type="date" value={c.patient.date} onChange={(e) => setP("date", e.target.value)} className={input} />
        </label>
        <label className="col-span-2 sm:col-span-4">
          <span className={lab}>Indication</span>
          <input value={c.patient.indication} onChange={(e) => setP("indication", e.target.value)} placeholder="e.g. NSTEMI, exertional angina, TMT positive" className={input} />
        </label>
        <label className="col-span-1 sm:col-span-2">
          <span className={lab}>Access</span>
          <input value={c.procedure.access} onChange={(e) => setR("access", e.target.value)} className={input} />
        </label>
        <label className="col-span-1 sm:col-span-2">
          <span className={lab}>Catheters</span>
          <input value={c.procedure.catheters} onChange={(e) => setR("catheters", e.target.value)} placeholder="e.g. TIG 5F" className={input} />
        </label>
        <label className="col-span-2 sm:col-span-1">
          <span className={lab}>LVEF %</span>
          <input value={c.procedure.lvef} onChange={(e) => setR("lvef", e.target.value)} className={input} />
        </label>
        <label className="col-span-2 sm:col-span-3">
          <span className={lab}>Plan</span>
          <input value={c.procedure.notes} onChange={(e) => setR("notes", e.target.value)} placeholder="e.g. Heart team discussion; PCI to LAD" className={input} />
        </label>
      </div>
    </details>
  );
}

/* ---------------------------------------------------------------- patient view */

function PatientView({
  c,
  svgRef,
  marks,
  onNotes,
  onPrint,
  btn,
}: {
  c: CaseFile;
  svgRef: React.RefObject<SVGSVGElement | null>;
  marks: Partial<Record<SegId, SegmentMark>>;
  onNotes: (s: string) => void;
  onPrint: (html: string) => void;
  btn: string;
}) {
  // One line per vessel, worst lesion first
  const findings = VESSEL_ORDER.flatMap((v) => {
    const ls = c.lesions.filter((l) => l.segments.length && lesionVessel(l) === v).sort((a, b) => b.severity - a.severity);
    return ls.length ? [{ v, worst: ls[0].severity, count: ls.length }] : [];
  });
  const firstName = c.patient.name.trim().split(/\s+/)[0];

  const print = () => {
    const svg = svgRef.current?.outerHTML ?? "";
    const list = findings.length
      ? `<ul>${findings.map((f) => `<li><b>${esc(PATIENT_VESSEL[f.v].name)}</b>, which ${esc(PATIENT_VESSEL[f.v].what)}: ${esc(plainSeverity(f.worst))}${f.count > 1 ? `, in ${f.count} places` : ""}.</li>`).join("")}</ul>`
      : "<p>No narrowing was marked in the heart arteries.</p>";
    const notes = c.procedure.notes.trim() ? `<h2>What happens next</h2><p>${esc(c.procedure.notes.trim())}</p>` : "";
    onPrint(`<h1>Your angiogram result${firstName ? `, ${esc(firstName)}` : ""}</h1><p>${esc(impression(c))}.</p>${svg}<h2>What we found</h2>${list}${notes}<p>Please ask your doctor if anything here is unclear.</p>`);
  };

  return (
    <div className="rounded-3xl border border-royal-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gold-600">For the patient</p>
          <h3 className="mt-1 font-heading text-2xl font-semibold text-royal-950">Your angiogram result{firstName ? `, ${firstName}` : ""}</h3>
        </div>
        <button type="button" onClick={print} className={cn(btn, "border-gold-400 bg-gold-400 font-semibold text-royal-950 hover:bg-gold-300")}>
          <Printer className="size-3.5" aria-hidden="true" /> Print for the patient
        </button>
      </div>
      <p className="mt-2 text-sm text-ink-soft">
        Your heart muscle gets its blood from three main arteries on its surface. The picture shows them, with any narrowing we found marked in colour.
      </p>

      <CoronaryDiagram ref={svgRef} dominance={c.dominance} marks={marks} variant="patient" className="mx-auto mt-3 w-full max-w-[420px]" />

      <h4 className="mt-2 text-sm font-semibold text-royal-950">What we found</h4>
      {findings.length ? (
        <ul className="mt-2 space-y-2">
          {findings.map((f) => (
            <li key={f.v} className="flex gap-3 rounded-2xl bg-mist-50 px-3 py-2.5 text-sm text-ink-soft">
              <span className="mt-1.5 size-3 shrink-0 rounded-full" style={{ background: severityColour(f.worst) }} aria-hidden="true" />
              <span>
                <span className="font-semibold text-royal-950">{PATIENT_VESSEL[f.v].name}</span>, which {PATIENT_VESSEL[f.v].what}: {plainSeverity(f.worst)}
                {f.count > 1 ? `, in ${f.count} places` : ""}.
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-mist-700">No narrowing has been marked yet.</p>
      )}

      <label className="mt-5 block">
        <span className="text-xs font-semibold uppercase tracking-widest text-royal-700">What happens next (written by the doctor)</span>
        <textarea
          value={c.procedure.notes}
          onChange={(e) => onNotes(e.target.value)}
          rows={3}
          placeholder="e.g. We will open the narrowing in the front artery with a stent. Continue your aspirin and statin."
          className="mt-2 w-full rounded-xl border border-mist-200 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-royal-400"
        />
      </label>
      <p className="mt-2 text-xs text-mist-700">The same text is used as the plan in the clinician report.</p>
    </div>
  );
}
