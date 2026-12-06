 import Image from "next/image";
import Link from "next/link";
import { aerial, closeUps } from "@/features/site-content/story";
import type { ReactNode } from "react";
import type { PublicImage } from "@/features/news/model";
import { ShareLink } from "@/components/site/share-link";
import styles from "./content.module.css";

const covers = {
  dormitory: { photo: aerial[0], label: "Telkom University Dormitory" },
  achievements: { photo: closeUps[1], label: "Telkom University Dormitory" },
  residents: { photo: closeUps[2], label: "Kehidupan asrama" },
  events: { photo: closeUps[0], label: "Agenda asrama" },
  news: { photo: aerial[1], label: "Kabar asrama" },
};

type ContentPageProps = {
  title: string;
  children: ReactNode;
  shareable?: boolean;
  cover?: keyof typeof covers;
  intro?: string;
  back?: { href: string; label: string };
  afterContent?: ReactNode;
};

export function ContentPage({ title, children, shareable = false, cover, intro, back, afterContent }: ContentPageProps) {
  const masthead = cover ? covers[cover] : undefined;
  return (
    <main id="konten">
      <div className={styles.page}>
        <header className={styles.masthead} data-cover={cover} data-parallax={cover ? undefined : ""}>
          <div className={styles.mastheadCopy}>
            {back && <Link className={styles.back} href={back.href} prefetch={false}>← {back.label}</Link>}
            {masthead && <p className={styles.eyebrow}>{masthead.label}</p>}
            <h1>{title}</h1>
            {intro && <p className={styles.lede}>{intro}</p>}
            {shareable && <ShareLink />}
          </div>
          {masthead && (
            <figure className={styles.cover} data-parallax>
              <Image src={masthead.photo.src} alt={masthead.photo.alt} fill preload
                sizes="(max-width: 45rem) 91vw, 46vw" style={{ objectPosition: masthead.photo.focus }} />
            </figure>
          )}
        </header>
        <div className={styles.pageContent}>{children}</div>
      </div>
      {afterContent}
    </main>
  );
}

export function ContentDate({ value }: { value?: string }) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return (
    <time className={styles.date} dateTime={value}>
      {new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(date)}
    </time>
  );
}

export function ContentImage({ image }: { image: PublicImage }) {
  return (
    <figure className={styles.media} data-parallax>
      <Image unoptimized src={image.url} alt={image.alt} width={image.width} height={image.height} />
    </figure>
  );
}

export function ListFeedback({ message }: { message: string }) {
  return <p className={styles.notice}>{message}</p>;
}

export function ContentLoading() {
  return <main id="konten" className={styles.page}><p role="status">Memuat konten…</p></main>;
}

// Kotak kosong pengganti gambar. Murni CSS, tanpa file. Diganti gambar asli saat admin mengunggah.
export function ImageSlot() {
  return <div className={styles.slot} aria-hidden="true" />;
}
