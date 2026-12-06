"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import logo from "@/assets/telkom-dorm.png";
import { isActive, siteNav } from "./nav";
import styles from "./site.module.css";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Warna header (putih / gelap) mengikuti latar section yang sedang berada di bawahnya.
  useEffect(() => {
    let frame = 0;
    const probe = () => {
      frame = 0;
      const stack = document.elementsFromPoint(window.innerWidth / 2, 36);
      let tone = "dark";
      for (const element of stack) {
        const holder = element.closest<HTMLElement>("[data-tone]");
        if (holder && holder !== document.documentElement) { tone = holder.dataset.tone ?? "dark"; break; }
      }
      if (document.documentElement.dataset.tone !== tone) document.documentElement.dataset.tone = tone;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(probe); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const timer = window.setTimeout(schedule, 60);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [pathname]);

  useEffect(() => {
    document.documentElement.classList.toggle("menu-lock", open);
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("menu-lock");
    };
  }, [open]);

  return (
    <>
      <header className={`${styles.header} ${open ? styles.headerOpen : ""}`}>
        <Link href="/" prefetch={false} className={styles.logoBadge} aria-label="Telkom University Dormitory, ke beranda" onClick={() => setOpen(false)}>
          <Image unoptimized priority src={logo} alt="" className={styles.logo} />
        </Link>
        <div className={styles.headerRight}>
          <Link href="/events" prefetch={false} className={styles.hdrPill} onClick={() => setOpen(false)}>Kegiatan</Link>
          <button
            type="button"
            ref={buttonRef}
            className={styles.burger}
            aria-expanded={open}
            aria-controls="menu-utama"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            onClick={() => setOpen((value) => !value)}
          >
            <span /><span /><span />
          </button>
        </div>
      </header>

      <div id="menu-utama" className={`${styles.menu} ${open ? styles.menuOpen : ""}`} inert={!open} data-lenis-prevent>
        <div className={styles.menuSheet}>
          <nav aria-label="Navigasi utama" className={styles.menuNav}>
            <ul>
              {siteNav.map(({ href, label }, index) => (
                <li key={href} style={{ "--i": index } as CSSProperties}>
                  <Link href={href} prefetch={false} aria-current={isActive(pathname, href) ? "page" : undefined} onClick={() => setOpen(false)}>
                    <span>{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className={styles.menuFoot}>
            <strong>Telkom University Dormitory</strong>
            Asrama Putra dan Putri Telkom University
          </p>
        </div>
      </div>
    </>
  );
}
