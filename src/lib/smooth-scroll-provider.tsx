"use client";

import { ReactNode, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type Lenis from "lenis";

/**
 * Site-wide smooth scroll. Wraps the app once (in the root layout) and:
 *  - runs Lenis's inertial scroll loop. The library is loaded after the page is ready, so it never
 *    delays the first view; until then the browser's own scrolling works as usual.
 *  - resets scroll to the top on every route change (Lenis owns the scroll
 *    position, so the browser's own scroll-restoration doesn't apply).
 *  - respects prefers-reduced-motion by skipping Lenis entirely and letting
 *    the browser's native (instant) scroll take over.
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    // Touch screens keep their native scrolling (Lenis only smooths the mouse wheel), so skip the download there.
    if (window.matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches) return;

    let cancelled = false;
    import("lenis")
      .then(({ default: LenisScroll }) => {
        if (cancelled) return;
        lenisRef.current = new LenisScroll({
          duration: 1.1,
          easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          smoothWheel: true,
          autoRaf: true,
        });
      })
      .catch(() => {
        // Could not load (offline, blocked): native scrolling stays in place.
      });

    return () => {
      cancelled = true;
      lenisRef.current?.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Scroll to top on every route change, instantly (no glide across page content).
  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname]);

  return <>{children}</>;
}
