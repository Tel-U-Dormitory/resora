"use client";

import { ContentPage } from "@/components/public-content/ui";
import styles from "@/components/site/site.module.css";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <ContentPage title="Konten belum dapat dimuat">
      <button className={styles.shareBtn} type="button" onClick={reset}>Coba lagi</button>
    </ContentPage>
  );
}
