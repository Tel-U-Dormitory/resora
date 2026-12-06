import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { aerial, closeUps } from "@/features/site-content/story";
import styles from "./cinematic.module.css";
import { PinStage } from "./pin-stage";
import siteStyles from "./site.module.css";

const vars = (values: Record<string, string | number>) => values as CSSProperties;
const pad = (value: number) => String(value).padStart(2, "0");

// Foto kawasan dan judul bergerak pada kecepatan berbeda.
export function CinematicHero() {
  const photo = aerial[0];
  return (
    <section className={`${styles.pin} ${styles.hero}`} data-past="false">
      <PinStage pastAt={0.58} />
      <div className={`${styles.stage} ${styles.heroStage}`}>
        <div className={styles.heroPhoto} data-parallax>
          <div className={styles.heroImg}>
            <Image className={styles.photo} src={photo.src} alt={photo.alt} fill preload sizes="100vw" style={{ objectPosition: photo.focus }} />
          </div>
          <div className={styles.scrim} />
        </div>
        <div className={styles.heroFrames} aria-hidden="true">
          <Image src={closeUps[1].src} alt="" width={360} height={400} sizes="20vw" />
          <Image src={aerial[2].src} alt="" width={480} height={300} sizes="25vw" />
        </div>

        <div className={styles.heroCopy}>
          <div className={styles.copyCol}>
            <div className={styles.copyBox}>
              <span className={styles.eyebrow}>Asrama Putra dan Putri</span>
              <h1 className={styles.heroTitle} aria-label="Telkom University Dormitory">
                {["Telkom University", "Dormitory"].map((word, index) => (
                  <span key={word} className={styles.word} aria-hidden="true">
                    <span style={vars({ "--d": `${index * 110}ms` })}>{word}</span>
                  </span>
                ))}
              </h1>
              <p className={styles.heroText}>
                Informasi kehidupan asrama, kegiatan, berita, dan profil Senior Resident Asrama Putra dan Putri Telkom University.
              </p>
              <div className={styles.actions}>
                <Link className={`${siteStyles.btn} ${siteStyles.btnLight}`} href="/asrama" prefetch={false}>Jelajahi asrama</Link>
                <Link className={`${siteStyles.btn} ${siteStyles.btnOutline}`} href="/events" prefetch={false}>Lihat kegiatan</Link>
              </div>
              <Link href="/senior-resident" className={styles.cue} prefetch={false}>Kenali Senior Resident</Link>
            </div>
          </div>
        </div>

        <div className={styles.heroCaption}>
          <div className={styles.captionInner}>
            <strong>Menjelajahi kawasan asrama</strong>
            <span>Dari udara hingga ke sudut-sudut hunian.</span>
          </div>
        </div>
      </div>
    </section>
  );
}

// Foto saling memudar sepanjang guliran, dengan gerakan kamera yang berganti arah.
export function AerialStory() {
  const total = aerial.length;
  return (
    <section
      className={`${styles.pin} ${styles.story}`}
      style={vars({ "--n": total, "--m": total - 1 })}
      id="tur-foto"
      aria-label="Menjelajahi kawasan asrama dari udara"
    >
      <PinStage steps={total} />
      <div className={`${styles.stage} ${styles.storyStage}`}>
        {aerial.map((item, index) => (
          <div key={item.src} className={`${styles.seg} ${styles.slide}`} style={vars({ "--i": index, "--dir": index % 2 ? -1 : 1 })}>
            <div className={styles.slideVisual} data-parallax>
              <div className={styles.slideImg}>
                <Image className={styles.photo} src={item.src} alt={item.alt} fill sizes="100vw" style={{ objectPosition: item.focus }} />
              </div>
              <div className={styles.scrim} />
            </div>
            <div className={styles.caption}>
              <span className={styles.kicker}>{pad(index + 1)}</span>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
            </div>
          </div>
        ))}
        <div className={styles.storyProgress} aria-hidden="true"><span /></div>
        <p className={styles.counter} aria-hidden="true" />
      </div>
    </section>
  );
}

// Bab "Dari dekat": foto tingkat mata bergeser ke samping mengikuti scroll vertikal, dengan kedalaman berbeda di tiap foto.
export function CloseUps() {
  const depth = [0.022, 0.034, 0.046, 0.028];
  return (
    <section className={`${styles.pin} ${styles.close}`} aria-labelledby="dekat-judul">
      <PinStage />
      <div className={`${styles.stage} ${styles.closeStage}`}>
        <div className={styles.track} data-track>
          <div className={styles.closeIntro}>
            <span className={styles.kickerDark}>Dari dekat</span>
            <h2 id="dekat-judul">Jalan-jalan di sekitar asrama</h2>
            <p>Susuri jalan di antara gedung, temukan pohon berbunga, lalu lihat senja dari lantai atas.</p>
          </div>
          {closeUps.map((item, index) => (
            <figure key={item.src} className={styles.card} data-parallax style={vars({ "--f": depth[index % depth.length] })}>
              <Image className={styles.cardImg} src={item.src} alt={item.alt} fill sizes="(max-width: 48rem) 70vw, 25rem" style={{ objectPosition: item.focus }} />
              <figcaption>
                <span>{pad(index + 1)}</span>
                {item.title}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
