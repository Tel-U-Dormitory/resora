"use client";

import Lenis from "lenis";
import { useEffect } from "react";

// Scroll halus berinersia (Lenis). Dimatikan untuk pengguna yang memilih "kurangi gerakan".
// Di layar sentuh scroll tetap native agar terasa alami.
export function SmoothScroll() {
  useEffect(() => {
    const enabled = window.matchMedia("(min-width: 48rem) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let lenis: Lenis | undefined;
    const sync = () => {
      lenis?.destroy();
      lenis = enabled.matches
        ? new Lenis({ lerp: 0.065, wheelMultiplier: 0.72, anchors: true, autoRaf: true })
        : undefined;
    };
    sync();
    enabled.addEventListener("change", sync);
    return () => {
      enabled.removeEventListener("change", sync);
      lenis?.destroy();
    };
  }, []);

  return null;
}
