import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./site.module.css";

type Props = { id: string; title: string; href?: string; linkLabel?: string; contained?: boolean; children: ReactNode };

export function HomeSection({ id, title, href, linkLabel = "Lihat semua", contained = true, children }: Props) {
  return (
    <section className={contained ? `${styles.section} ${styles.container}` : styles.section} aria-labelledby={id}>
      <div className={styles.sectionHead}>
        <h2 id={id}>{title}</h2>
        {href && <Link className={styles.sectionLink} href={href} prefetch={false}>{linkLabel}</Link>}
      </div>
      {children}
    </section>
  );
}

export function SectionFeedback({ message }: { message: string }) {
  return <p className={styles.empty}>{message}</p>;
}
