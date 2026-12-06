"use client";

import { useEffect, useRef } from "react";

const clamp = (value: number) => Math.min(1, Math.max(0, value));

// Mesin scroll untuk adegan "pinned". Elemen induk berupa bagian tinggi, dan elemen persis setelah penanda ini
// adalah panggung sticky. Mengisi variabel CSS di induk:
//   --p       progres 0..1 selama panggung menempel
//   --idx     nomor langkah aktif (jika steps diisi)
//   --travel  jarak geser horizontal dalam px (jika ada elemen [data-track])
// data-past="true" aktif setelah progres melewati pastAt.
export function PinStage({ steps = 0, pastAt }: { steps?: number; pastAt?: number }) {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const host = marker.current?.parentElement;
    const stage = marker.current?.nextElementSibling as HTMLElement | null;
    if (!host || !stage) return;
    const enabled = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const desktopHero = window.matchMedia("(min-width: 48rem) and (min-height: 38rem)");

    const track = stage.querySelector<HTMLElement>("[data-track]");
    let frame = 0;
    let listening = false;

    const measure = () => {
      if (track) host.style.setProperty("--travel", `${Math.max(0, track.scrollWidth - stage.clientWidth)}px`);
      if (pastAt !== undefined) host.style.setProperty("--hero-stage-height", `${stage.offsetHeight}px`);
    };
    const update = () => {
      frame = 0;
      if (!enabled.matches) {
        host.style.removeProperty("--p");
        host.dataset.past = "false";
        return;
      }
      const rect = host.getBoundingClientRect();
      const offset = pastAt !== undefined && !desktopHero.matches ? Math.min(0, window.innerHeight - stage.offsetHeight) : 0;
      const span = rect.height - stage.offsetHeight;
      const p = span > 0 ? clamp((offset - rect.top) / span) : 0;
      host.style.setProperty("--p", p.toFixed(4));
      if (steps) host.style.setProperty("--idx", String(Math.round(p * (steps - 1)) + 1));
      if (pastAt !== undefined) host.dataset.past = desktopHero.matches && p > pastAt ? "true" : "false";
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onResize = () => {
      measure();
      onScroll();
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !listening) {
          listening = true;
          measure();
          update();
          window.addEventListener("scroll", onScroll, { passive: true });
          window.addEventListener("resize", onResize);
        } else if (!entry.isIntersecting && listening) {
          listening = false;
          window.removeEventListener("scroll", onScroll);
          window.removeEventListener("resize", onResize);
        }
      },
      { rootMargin: "100px 0px" },
    );
    observer.observe(host);
    const resizeObserver = pastAt !== undefined ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(stage);
    enabled.addEventListener("change", onResize);
    desktopHero.addEventListener("change", onResize);
    measure();
    update();
    document.fonts?.ready.then(measure);

    return () => {
      observer.disconnect();
      resizeObserver?.disconnect();
      enabled.removeEventListener("change", onResize);
      desktopHero.removeEventListener("change", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [steps, pastAt]);

  return <span ref={marker} hidden />;
}
