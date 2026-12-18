"use client";

import { useEffect, useRef, useState } from "react";
import { Hash, Loader2, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { VIEWS, angleLabel } from "@/lib/coronary-3d";
import type { Dominance, SegId } from "@/lib/syntax-score";
import type { CoronaryScene, Look, Mark } from "./coronary-scene";

interface Props {
  dominance: Dominance;
  marks: Partial<Record<SegId, Mark>>;
  diffuse: SegId[];
  active: SegId[];
  onSegment: (id: SegId) => void;
  /** Called when WebGL is not available, so the parent can fall back to the 2D diagram */
  onUnavailable: () => void;
}

const START = VIEWS[0];
const near = (a: number, b: number) => Math.abs(a - b) < 3;

/**
 * 3D coronary tree with a C-arm: drag to change the angle, pick a standard view, switch between a shaded 3D
 * look and a fluoroscopy-style angiogram where stenoses show as narrowings. three.js loads only when this mounts.
 */
export function Coronary3D({ dominance, marks, diffuse, active, onSegment, onUnavailable }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const labelHost = useRef<HTMLDivElement>(null);
  const scene = useRef<CoronaryScene | null>(null);
  const pick = useRef(onSegment);
  const unavailable = useRef(onUnavailable);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState({ alpha: START.alpha, beta: START.beta });
  const [look, setLook] = useState<Look>("3d");
  const [numbers, setNumbers] = useState(true);

  useEffect(() => {
    pick.current = onSegment;
    unavailable.current = onUnavailable;
  });

  useEffect(() => {
    let cancelled = false;
    import("./coronary-scene")
      .then(({ CoronaryScene }) => {
        if (cancelled || !host.current || !labelHost.current) return;
        try {
          const s = new CoronaryScene(
            host.current,
            labelHost.current,
            (id) => pick.current(id),
            (alpha, beta) => setView({ alpha, beta }),
          );
          s.setView(START.alpha, START.beta);
          scene.current = s;
          setReady(true);
        } catch {
          unavailable.current();
        }
      })
      .catch(() => unavailable.current());
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.setModel({ dominance, marks, diffuse, active });
  }, [ready, dominance, marks, diffuse, active]);
  useEffect(() => {
    scene.current?.setLook(look);
  }, [ready, look]);
  useEffect(() => {
    scene.current?.setNumbers(numbers);
  }, [ready, numbers]);

  const goTo = (alpha: number, beta: number) => {
    setView({ alpha, beta });
    scene.current?.setView(alpha, beta);
  };
  const current = VIEWS.find((v) => near(v.alpha, view.alpha) && near(v.beta, view.beta));
  const angio = look === "angio";

  return (
    <div>
      <div
        className={cn(
          "relative mx-auto aspect-[1/1] w-full max-w-[560px] overflow-hidden rounded-2xl sm:aspect-[1.08/1]",
          angio ? "bg-[#a4aaac]" : "bg-transparent",
        )}
      >
        <div ref={host} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
        {/* Fluoroscopy screen: vignette and grain over the angiogram */}
        {angio && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.5) 100%), url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.18'/%3E%3C/svg%3E\")",
            }}
          />
        )}
        <div ref={labelHost} aria-hidden="true" className={cn("seg-labels pointer-events-none absolute inset-0", angio && "seg-labels-angio")} />

        {!ready && (
          <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-royal-200">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading 3D heart…
          </p>
        )}

        {/* Look switch */}
        <div className="absolute top-2 left-2 flex rounded-lg border border-white/15 bg-royal-950/80 p-0.5 backdrop-blur" role="group" aria-label="Picture">
          {(
            [
              ["3d", "3D"],
              ["angio", "Angio"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={look === v}
              onClick={() => setLook(v)}
              className={cn("rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors", look === v ? "bg-gold-400 text-royal-950" : "text-royal-100 hover:text-white")}
            >
              {label}
            </button>
          ))}
        </div>

        {/* C-arm angle */}
        <div className="absolute bottom-2 left-2 rounded-lg bg-royal-950/80 px-2.5 py-1.5 text-[11px] text-royal-100 backdrop-blur">
          <span className="font-semibold tabular-nums text-gold-300">{angleLabel(view.alpha, view.beta)}</span>
          {current && <span className="ml-1.5 hidden sm:inline">· {current.name}</span>}
        </div>
        <div className="absolute right-2 bottom-2 flex gap-1">
          <button
            type="button"
            onClick={() => setNumbers((n) => !n)}
            aria-pressed={numbers}
            title="Segment numbers"
            className={cn("rounded-lg bg-royal-950/80 p-1.5 backdrop-blur", numbers ? "text-gold-300" : "text-royal-200 hover:text-white")}
          >
            <Hash className="size-4" aria-hidden="true" />
            <span className="sr-only">Segment numbers</span>
          </button>
          <button type="button" onClick={() => goTo(START.alpha, START.beta)} title="Reset the view" className="rounded-lg bg-royal-950/80 p-1.5 text-royal-200 backdrop-blur hover:text-white">
            <RotateCcw className="size-4" aria-hidden="true" />
            <span className="sr-only">Reset the view</span>
          </button>
        </div>
      </div>

      {/* Standard views */}
      <div className="relative -mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Standard views">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            onClick={() => goTo(v.alpha, v.beta)}
            aria-pressed={current?.id === v.id}
            title={v.shows}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors",
              current?.id === v.id ? "border-gold-400 bg-gold-400 text-royal-950" : "border-white/15 bg-white/5 text-royal-100 hover:border-gold-400/60 hover:text-white",
            )}
          >
            {v.name}
          </button>
        ))}
      </div>
      <p className="relative mt-1 min-h-4 text-[11px] text-royal-300">{current ? `Best for: ${current.shows}.` : "Drag the heart or use the arrow keys to swing the C-arm."}</p>
    </div>
  );
}
