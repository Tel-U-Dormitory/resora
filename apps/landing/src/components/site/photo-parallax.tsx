"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function PhotoParallax() {
  const pathname = usePathname();

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const main = document.querySelector("main");
    if (!main) return;

    const visible = new Set<HTMLElement>();
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!motion.matches) return;
      const height = window.innerHeight;
      const offsets = [...visible].map((element) => {
        const box = element.getBoundingClientRect();
        const progress = Math.max(-1, Math.min(1, (box.top + box.height / 2 - height / 2) / (height / 2)));
        return { element, offset: progress * Math.min(22, box.height * .065) };
      });
      offsets.forEach(({ element, offset }) => element.style.setProperty("--photo-depth", `${offset.toFixed(2)}px`));
    };
    const schedule = () => { if (!frame && motion.matches) frame = requestAnimationFrame(update); };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const element = entry.target as HTMLElement;
        if (entry.isIntersecting) visible.add(element);
        else visible.delete(element);
      }
      schedule();
    });
    const tracked = new Set<HTMLElement>();
    const sync = () => {
      for (const element of tracked) {
        if (!main.contains(element) || !motion.matches) {
          observer.unobserve(element);
          visible.delete(element);
          tracked.delete(element);
          element.style.removeProperty("--photo-depth");
        }
      }
      if (!motion.matches) return;
      main.querySelectorAll<HTMLElement>("[data-parallax]").forEach((element) => {
        if (!tracked.has(element)) {
          tracked.add(element);
          observer.observe(element);
        }
      });
      schedule();
    };
    const changes = new MutationObserver(sync);
    changes.observe(main, { childList: true, subtree: true });
    motion.addEventListener("change", sync);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    sync();

    return () => {
      observer.disconnect();
      changes.disconnect();
      motion.removeEventListener("change", sync);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
      tracked.forEach((element) => element.style.removeProperty("--photo-depth"));
    };
  }, [pathname]);

  return null;
}
