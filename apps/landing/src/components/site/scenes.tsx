"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { aerial, closeUps } from "@/features/site-content/story";
import btn from "./site.module.css";
import styles from "./scenes.module.css";

const photos = [aerial[0], aerial[1], aerial[2], aerial[3], closeUps[0], closeUps[1], closeUps[2], closeUps[3]];
const vars = (values: Record<string, string | number>) => values as CSSProperties;

type Obj = { k: "photo" | "coin" | "die" | "polaroid" | "sticker"; v?: "star" | "bolt" | "heart" | "hai"; x: number; y: number; s: number; d: number; r: number; p?: number; ar?: number; hm?: boolean };

// x,y: posisi dari tengah layar (% lebar, % tinggi). s: ukuran (vw). d: kedalaman (semakin besar semakin cepat melintas). r: kemiringan.
const objects: Obj[][] = [
  [
    { k: "polaroid", p: 5, x: -32, y: 33, s: 11, d: 1, r: -7, ar: 0.82 },
    { k: "polaroid", p: 0, x: 31, y: 31, s: 15, d: 1.3, r: 6, ar: 1.02 },
    { k: "sticker", v: "star", x: -36, y: -27, s: 6.5, d: 1.1, r: -12 },
    { k: "sticker", v: "bolt", x: 37, y: -29, s: 5, d: 0.9, r: 14 },
    { k: "sticker", v: "hai", x: -42, y: 5, s: 9, d: 1.2, r: -9, hm: true },
    { k: "sticker", v: "heart", x: 42, y: 4, s: 5.5, d: 1, r: 11 },
    { k: "sticker", v: "star", x: 9, y: -41, s: 3.2, d: 0.7, r: 24, hm: true },
  ],
  [
    { k: "coin", x: -38, y: -22, s: 2.6, d: 0.7, r: 0 },
    { k: "coin", x: 36, y: -26, s: 3, d: 0.9, r: 14 },
    { k: "coin", x: -24, y: 31, s: 3.6, d: 1.2, r: -8 },
    { k: "coin", x: 30, y: 33, s: 2.4, d: 0.8, r: 22 },
    { k: "coin", x: 0, y: -41, s: 2, d: 0.6, r: 0 },
    { k: "coin", x: 44, y: 5, s: 4.4, d: 1.4, r: -16 },
    { k: "die", x: -43, y: 3, s: 5, d: 1.1, r: 18 },
  ],
  [
    { k: "photo", p: 2, x: -32, y: -25, s: 16, d: 1.25, r: -4, ar: 1.45 },
    { k: "photo", p: 6, x: 33, y: -33, s: 13, d: 1, r: 5, ar: 1.3 },
    { k: "photo", p: 4, x: -40, y: 22, s: 12, d: 0.9, r: 6, ar: 0.85 },
    { k: "photo", p: 3, x: 31, y: 21, s: 18, d: 1.4, r: -6, ar: 1.5 },
    { k: "photo", p: 7, x: 2, y: 41, s: 11, d: 0.8, r: 3, ar: 1.4 },
    { k: "photo", p: 1, x: -8, y: -42, s: 9, d: 0.7, r: -3, ar: 1.3, hm: true },
    { k: "die", x: -16, y: -33, s: 4.2, d: 1, r: 20 },
    { k: "coin", x: 12, y: -23, s: 2.4, d: 0.9, r: 10 },
    { k: "coin", x: -22, y: 35, s: 3, d: 1.1, r: -20 },
    { k: "coin", x: 42, y: 2, s: 3.6, d: 1.3, r: 0 },
    { k: "coin", x: -44, y: -4, s: 2.6, d: 0.8, r: 15 },
  ],
  [
    { k: "photo", p: 0, x: -36, y: -30, s: 15, d: 1.1, r: -6, ar: 1.4 },
    { k: "photo", p: 5, x: 37, y: 27, s: 12, d: 1.3, r: 7, ar: 0.8 },
    { k: "die", x: 40, y: -30, s: 8, d: 1.4, r: 25 },
    { k: "die", x: -38, y: 31, s: 6.5, d: 1.2, r: -20 },
    { k: "coin", x: 0, y: -40, s: 2.4, d: 0.7, r: 0 },
    { k: "coin", x: 14, y: 36, s: 3.2, d: 1, r: 12 },
    { k: "coin", x: -44, y: 4, s: 3.8, d: 1.3, r: -8 },
    { k: "coin", x: 45, y: 0, s: 2.8, d: 0.9, r: 20 },
  ],
];

const stickers = {
  star: { fill: "#ffc93c", d: "M50 5 L62 37 L96 38 L69 59 L79 93 L50 73 L21 93 L31 59 L4 38 L38 37 Z" },
  bolt: { fill: "#2b060c", d: "M58 4 L16 58 L45 58 L36 96 L84 38 L55 38 Z" },
  heart: { fill: "#e1112b", d: "M50 88 C10 58 6 30 28 20 C40 15 50 24 50 32 C50 24 60 15 72 20 C94 30 90 58 50 88 Z" },
  hai: { fill: "#ffc6cf", d: "M8 14 Q8 6 16 6 H84 Q92 6 92 14 V56 Q92 64 84 64 H52 L34 90 L36 64 H16 Q8 64 8 56 Z" },
};

function Sticker({ v }: { v: keyof typeof stickers }) {
  const item = stickers[v];
  return (
    <svg viewBox="0 0 100 100" className={styles.stk} aria-hidden="true">
      <g transform="translate(5 6)"><path d={item.d} fill="#2b060c" stroke="#2b060c" strokeWidth="11" strokeLinejoin="round" /></g>
      <path d={item.d} fill="#fbf7ee" stroke="#fbf7ee" strokeWidth="11" strokeLinejoin="round" />
      <path d={item.d} fill={item.fill} />
      {v === "hai" && <text x="50" y="47" textAnchor="middle" className={styles.stkText}>HAI!</text>}
    </svg>
  );
}

function Floater({ o, i }: { o: Obj; i: number }) {
  return (
    <span
      className={`${styles.o} ${styles[o.k]}`}
      data-o=""
      data-x={o.x} data-y={o.y} data-d={o.d} data-r={o.r}
      data-hm={o.hm ? "" : undefined}
      style={vars({ "--w": o.s, "--ar": o.ar ?? 1, "--i": i, "--bt": `${5 + (i % 4)}s` })}
    >
      <span className={styles.oIn}>
        {o.k === "polaroid" && o.p !== undefined ? (
          <>
            <span className={styles.polImg}>
              <Image src={photos[o.p].src} alt="" fill sizes="(max-width: 48rem) 40vw, 18vw" style={{ objectPosition: photos[o.p].focus }} />
            </span>
            <span className={styles.tape} />
          </>
        ) : o.k === "photo" && o.p !== undefined ? (
          <Image src={photos[o.p].src} alt="" fill sizes="(max-width: 48rem) 40vw, 18vw" style={{ objectPosition: photos[o.p].focus }} />
        ) : o.k === "sticker" && o.v ? <Sticker v={o.v} /> : <span className={styles.face} />}
      </span>
    </span>
  );
}

function Highlight({ pill, href, word }: { pill: string; href: string; word: string }) {
  return (
    <span className={styles.hl} data-hl="pill">
      <Link href={href} prefetch={false} className={styles.hlPill}>{pill}</Link>
      <span className={styles.hlWord} role="img" aria-label={word}>
        {word.split("").map((letter, index) => <span key={index} className={styles.hlLetter} style={vars({ "--k": index })} aria-hidden="true">{letter}</span>)}
      </span>
    </span>
  );
}

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = (a: number, b: number, value: number) => { const t = clamp((value - a) / (b - a)); return t * t * (3 - 2 * t); };
const grow = (u: number) => 0.3 * Math.pow(46.7, Math.max(u, 0)); // skala kamera: kecil -> normal -> raksasa
const T0 = 0.31; // adegan pertama sudah berukuran normal saat halaman dibuka
const N = 4;

export function HomeScenes() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;

    const stage = section.querySelector<HTMLElement>("[data-stage]")!;
    const scenes = [...section.querySelectorAll<HTMLElement>("[data-scene]")].map((el) => ({
      el,
      live: el.style.visibility === "visible",
      text: el.querySelector<HTMLElement>("[data-text]")!,
      hl: el.querySelector<HTMLElement>("[data-hl]"),
      objs: [...el.querySelectorAll<HTMLElement>("[data-o]")].map((node) => ({
        node, x: +node.dataset.x!, y: +node.dataset.y!, d: +node.dataset.d!, r: +node.dataset.r!, hm: node.dataset.hm !== undefined,
      })),
    }));
    const overlays = [...section.querySelectorAll<HTMLElement>("[data-overlay]")];
    const bgs = [...section.querySelectorAll<HTMLElement>("[data-bg]")];
    const cue = section.querySelector<HTMLElement>("[data-cue]");
    const small = window.matchMedia("(max-width: 48rem)");
    const fine = window.matchMedia("(pointer: fine)");
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const H = window.innerHeight;
      const W = window.innerWidth;
      const span = rect.height - H;
      const P = (span > 0 ? clamp(-rect.top / span) : 0) * (N - T0);
      const xm = small.matches ? 0.8 : 1;
      pointer.x += (pointer.tx - pointer.x) * 0.08;
      pointer.y += (pointer.ty - pointer.y) * 0.08;

      const local = (k: number) => P - (k - T0);
      scenes.forEach((scene, k) => {
        const u = local(k);
        const live = u > -0.14 && u < 1.04;
        if (live !== scene.live) { scene.el.style.visibility = live ? "visible" : "hidden"; scene.live = live; }
        if (!live) return;

        const scale = grow(u);
        const enter = k === 0 ? 1 : clamp((u + 0.12) / 0.1);
        const exit = (1 - 0.45 * smooth(0.55, 0.8, u)) * (1 - smooth(0.85, 1, u));
        scene.text.style.transform = `scale(${scale.toFixed(4)})`;
        scene.text.style.opacity = (enter * exit).toFixed(3);

        if (scene.hl) {
          const state = u < 0.22 ? "pill" : u < 0.32 ? "block" : "word";
          if (scene.hl.dataset.hl !== state) scene.hl.dataset.hl = state;
        }
        for (const o of scene.objs) {
          if (small.matches && o.hm) { o.node.style.opacity = "0"; continue; }
          const z = Math.pow(scale, o.d);
          const px = ((o.x * W) / 100) * xm * z + pointer.x * 18 * o.d;
          const py = ((o.y * H) / 100) * z + pointer.y * 12 * o.d;
          o.node.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) translate(-50%,-50%) rotate(${o.r}deg) scale(${z.toFixed(3)})`;
          o.node.style.opacity = (enter * (1 - smooth(6, 10, z))).toFixed(3);
        }
      });

      overlays.forEach((overlay) => {
        const k = +overlay.dataset.overlay!;
        const fill = smooth(0.78, 0.95, local(k));
        const clear = k + 1 < N ? 1 - smooth(0, 0.14, local(k + 1)) : 1;
        const value = fill * clear;
        overlay.style.opacity = value.toFixed(3);
        overlay.style.visibility = value > 0.001 ? "visible" : "hidden";
      });
      bgs.forEach((bg) => { bg.style.opacity = smooth(0, 0.12, local(+bg.dataset.bg!)).toFixed(3); });

      const u3 = local(3);
      const tone = u3 > 0.06 && u3 < 0.8 ? "light" : "dark";
      if (stage.dataset.tone !== tone) stage.dataset.tone = tone;
      if (cue) cue.style.opacity = (1 - smooth(0, 0.16, P)).toFixed(3);

      if (Math.abs(pointer.tx - pointer.x) > 0.002 || Math.abs(pointer.ty - pointer.y) > 0.002) schedule();
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const move = (event: PointerEvent) => {
      if (!fine.matches) return;
      pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (event.clientY / window.innerHeight - 0.5) * 2;
      schedule();
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pointermove", move, { passive: true });
    schedule();
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);

  const scene = (k: number, className: string, children: ReactNode, extra?: ReactNode) => (
    <div
      key={k}
      className={`${styles.scene} ${styles[className]}`}
      data-scene={k}
      style={{ ...vars({ "--k": k }), visibility: k === 0 ? "visible" : "hidden" }}
    >
      <div className={styles.objs} aria-hidden="true">{objects[k].map((o, i) => <Floater key={i} o={o} i={i + k * 3} />)}</div>
      <div className={styles.textWrap} data-text style={k === 0 ? undefined : { transform: "scale(.3)", opacity: 0 }}>{children}</div>
      {extra}
    </div>
  );

  return (
    <section ref={sectionRef} className={styles.scenes} data-tone="dark" style={vars({ "--n": N })}>
      <div className={styles.stage} data-stage data-tone="dark">
        <div className={`${styles.bg} ${styles.bg0}`} />
        <div className={`${styles.bg} ${styles.bg2}`} data-bg="2" />
        <div className={`${styles.bg} ${styles.bg3}`} data-bg="3" />

        {scene(0, "s0", (
          <h1 className={styles.stmt} style={vars({ "--ch": 19 })}>
            <span className={styles.l1}>Telkom University</span>
            <span className={styles.l2}>
              <span className={styles.scrib}>
                Dormitory
                <svg className={styles.scribLine} viewBox="0 0 320 20" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M4 13 C 50 3, 92 19, 144 9 S 244 5, 316 12" fill="none" stroke="#ffc6cf" strokeWidth="7" strokeLinecap="round" />
                </svg>
              </span>
            </span>
          </h1>
        ))}
        {scene(1, "s1", (
          <h2 className={styles.stmt} style={vars({ "--ch": 14 })}>
            <span className={styles.line}>Di asrama ada</span>
            <span className={styles.line}><Highlight pill="Tentang" href="/asrama" word="KITA" /> yang saling</span>
            <span className={styles.line}>mendukung</span>
          </h2>
        ), <Link href="/asrama" prefetch={false} className={`${btn.btn3d} ${styles.sceneCta}`}>Tentang asrama</Link>)}
        {scene(2, "s2", (
          <h2 className={styles.stmt} style={vars({ "--ch": 18 })}>
            <span className={styles.line}>Setiap gedung</span>
            <span className={styles.line}>punya <Highlight pill="Senior Resident" href="/senior-resident" word="PENDAMPING" /></span>
            <span className={styles.line}>yang siap membantu</span>
          </h2>
        ), <Link href="/senior-resident" prefetch={false} className={`${btn.btn3d} ${styles.sceneCta}`}>Senior Resident</Link>)}
        {scene(3, "s3", (
          <h2 className={styles.stmt} style={vars({ "--ch": 15 })}>
            <span className={styles.line}>Ada cerita baru</span>
            <span className={styles.line}>di setiap</span>
            <span className={styles.line}><Highlight pill="Lihat kegiatan" href="/events" word="KEGIATAN" /></span>
          </h2>
        ), <Link href="/events" prefetch={false} className={`${btn.btn3d} ${btn.btn3dRed} ${styles.sceneCta}`}>Lihat kegiatan</Link>)}

        {[1, 2, 3].map((k) => <div key={k} className={styles.overlay} data-overlay={k} style={vars({ "--k": k })} aria-hidden="true" />)}
      </div>
    </section>
  );
}
