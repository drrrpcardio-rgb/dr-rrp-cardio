import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MonitorPlay, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Aurora, HeartbeatLine } from "@/components/ui/Motion";
import { RotatingWord } from "@/components/ui/RotatingWord";
import { brand, founder } from "@/lib/site-data";

const headline = "Learn. Understand. Apply.";

const heroTools = [
  { label: "Echo simulator", href: "/echo-simulator" },
  { label: "ECG simulator", href: "/ecg-mastery" },
  { label: "Cath lab", href: "/cath-lab" },
  { label: "Echo calculators", href: "/echo-calculators" },
];

/** Entrance is CSS only (`.hero-rise`), so the text and photo show at once instead of waiting for the scripts. */
export function Hero() {
  return (
    <section className="relative overflow-hidden bg-royal-950 text-white">
      <Aurora />
      <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 opacity-40" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pt-36 pb-28 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:pt-44 lg:pb-36">
        <div>
          <span
            className="hero-rise mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-[0.16em] text-gold-300 uppercase backdrop-blur"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />
            {brand.name}
          </span>

          <h1 className="font-heading text-5xl leading-[1.02] font-semibold sm:text-7xl">
            {headline.split(" ").map((word, i) => (
              <span
                key={word + i}
                className={i === 2 ? "hero-rise block text-gold-400" : "hero-rise block"}
              >
                {word}
              </span>
            ))}
          </h1>

          <p className="hero-rise mt-7 max-w-xl text-lg leading-relaxed text-royal-100">
            ECG, echo and the cath lab, taught one case at a time. Structured, practical cardiology education for{" "}
            <RotatingWord
              words={["doctors", "postgraduates", "nurses", "cath lab technicians", "echo technicians"]}
              className="font-semibold text-gold-300"
            />
          </p>

          <div className="hero-rise mt-9 flex flex-col gap-4 sm:flex-row">
            <Button href="/courses" variant="gold" size="lg" icon={<ArrowRight size={18} />}>
              Explore Courses
            </Button>
            <Button
              href="/simulators"
              variant="ghost"
              size="lg"
              className="border border-white/30 text-white hover:bg-white/10"
              icon={<PlayCircle size={18} />}
            >
              Try the Free Simulators
            </Button>
          </div>

          <div className="hero-rise mt-8">
            <p className="text-xs font-semibold tracking-[0.16em] text-royal-200 uppercase">Free, in your browser</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {heroTools.map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm text-white backdrop-blur transition-colors hover:border-gold-400 hover:text-gold-300"
                >
                  {t.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        <div
          className="hero-rise relative mx-auto w-full max-w-sm lg:max-w-none"
        >
          <div className="absolute -right-3 -bottom-3 h-full w-full rounded-3xl border-2 border-gold-400/70" />
          <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-royal-900 shadow-2xl shadow-black/40">
            <Image
              src="/images/founder-portrait-1.webp"
              alt={`${founder.name}, ${founder.role}, ${brand.name}`}
              fill
              preload
              fetchPriority="high"
              sizes="(max-width: 1024px) 90vw, 480px"
              className="object-cover object-top"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-royal-950/95 to-transparent p-6 pt-20">
              <p className="font-heading text-lg font-semibold">{founder.name}</p>
              <p className="mt-0.5 text-xs text-royal-100">
                {founder.title} &middot; {founder.credentials}
              </p>
              <p className="mt-1 text-[0.7rem] tracking-wide text-gold-300 uppercase">
                Founded &amp; Led by {founder.name}
              </p>
            </div>
          </div>

          {/* Floating highlights */}
          <Link
            href="/simulators"
            className="float-slow absolute top-10 -left-4 hidden items-center gap-3 rounded-2xl border border-white/15 bg-royal-900/70 px-4 py-3 shadow-xl backdrop-blur-md transition-colors hover:border-gold-400/60 sm:flex lg:-left-12"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-gold-400 text-royal-950">
              <MonitorPlay size={18} aria-hidden="true" />
            </span>
            <span className="text-left leading-tight">
              <span className="block text-sm font-semibold text-white">Free simulators</span>
              <span className="block text-xs text-royal-200">Echo · TEE · ECG · Cath lab</span>
            </span>
          </Link>
        </div>
      </div>

      <HeartbeatLine className="absolute inset-x-0 bottom-0 h-24 w-full opacity-70 sm:h-32" />
    </section>
  );
}
