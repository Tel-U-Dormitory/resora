import Image from "next/image";
import type { CSSProperties } from "react";
import contentStyles from "@/components/public-content/content.module.css";
import { ContentDate, ContentImage, ImageSlot } from "@/components/public-content/ui";
import { DetailLink } from "@/components/public-content/detail-link";
import { HomeSection, SectionFeedback } from "@/components/site/home-section";
import { InfoGrid } from "@/components/site/info-grid";
import { HomeScenes } from "@/components/site/scenes";
import styles from "@/components/site/site.module.css";
import { EventCard } from "@/features/events/event-card";
import { NewsCard } from "@/features/news/news-card";
import { announcements, events, news } from "@/features/public-content/source.server";
import { dormLife, srOrganization } from "@/features/site-content/content";
import { safeLoad } from "@/features/site-content/safe-load";
import { aerial, closeUps } from "@/features/site-content/story";

export const dynamic = "force-dynamic";

const vars = (values: Record<string, string | number>) => values as CSSProperties;

function emptyMessage(failed: boolean, empty: string) {
  return failed ? "Konten belum dapat dimuat saat ini." : empty;
}

export default async function HomePage() {
  const [eventList, newsList, announcementList] = await Promise.all([
    safeLoad(() => events.list()),
    safeLoad(async () => (await news.list({ pageSize: 4 })).items),
    safeLoad(async () => (await announcements.list({ pageSize: 3 })).items),
  ]);

  const featured = newsList.items.find((article) => article.thumbnail) ?? newsList.items[0];
  const otherNews = newsList.items.filter((article) => article !== featured).slice(0, 3);

  return (
    <main id="konten">
      <HomeScenes />

      <section className={styles.newsHero} data-tone="dark" aria-labelledby="kabar-judul">
        <span className={styles.floatCard} aria-hidden="true" style={vars({ "--w": "clamp(6.5rem, 17vw, 16rem)", "--ar": 1.35, "--r": "-8deg", left: "4%", top: "16%" })}>
          <Image src={aerial[2].src} alt="" fill sizes="(max-width: 48rem) 30vw, 17vw" style={{ objectPosition: aerial[2].focus }} />
        </span>
        <span className={styles.floatCard} aria-hidden="true" style={vars({ "--w": "clamp(5.5rem, 13vw, 12rem)", "--ar": 0.85, "--r": "7deg", "--t": "8s", right: "5%", top: "20%" })}>
          <Image src={closeUps[0].src} alt="" fill sizes="(max-width: 48rem) 26vw, 13vw" style={{ objectPosition: closeUps[0].focus }} />
        </span>
        <h2 id="kabar-judul">Kabar asrama</h2>
        <p>Kegiatan, berita, dan pengumuman terbaru dari Telkom University Dormitory.</p>
      </section>

      <div className={styles.sheet} data-tone="light">
        <HomeSection id="kegiatan" title="Kegiatan terbaru" href="/events">
          {eventList.items.length ? (
            <ul className={contentStyles.grid}>
              {eventList.items.slice(0, 3).map((event) => <li key={event.slug}><EventCard event={event} /></li>)}
            </ul>
          ) : <SectionFeedback message={emptyMessage(eventList.failed, "Belum ada kegiatan publik.")} />}
        </HomeSection>

        {featured && (
          <HomeSection id="unggulan" title="Konten unggulan">
            <article className={styles.featured}>
              {featured.thumbnail ? <ContentImage image={featured.thumbnail} /> : <ImageSlot />}
              <div>
                <ContentDate value={featured.publishedAt} />
                <h3><DetailLink href={`/berita/${encodeURIComponent(featured.slug)}`} title={featured.title} /></h3>
                {featured.summary && <p>{featured.summary}</p>}
              </div>
            </article>
          </HomeSection>
        )}

        {(otherNews.length > 0 || !featured) && (
          <HomeSection id="berita" title="Berita dan dokumentasi" href="/berita">
            {otherNews.length ? (
              <ul className={contentStyles.grid}>
                {otherNews.map((article) => <li key={article.slug}><NewsCard article={article} /></li>)}
              </ul>
            ) : <SectionFeedback message={emptyMessage(newsList.failed, "Belum ada berita yang diterbitkan.")} />}
          </HomeSection>
        )}

        <HomeSection id="pengumuman" title="Pengumuman" href="/berita?kategori=pengumuman">
          {announcementList.items.length ? (
            <ul className={contentStyles.list}>
              {announcementList.items.slice(0, 3).map((item) => (
                <li key={item.slug} className={contentStyles.card}>
                  <ContentDate value={item.publishedAt} />
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                </li>
              ))}
            </ul>
          ) : <SectionFeedback message={emptyMessage(announcementList.failed, "Belum ada pengumuman resmi yang diterbitkan.")} />}
        </HomeSection>

        <HomeSection id="asrama" title="Kehidupan asrama" href="/asrama" linkLabel="Jelajahi asrama">
          <p className={styles.intro}>{dormLife.intro}</p>
          <InfoGrid items={dormLife.items} />
        </HomeSection>
      </div>

      <section className={styles.band} data-tone="dark" aria-labelledby="organisasi-judul">
        <div className={`${styles.container} ${styles.bandInner}`}>
          <div className={styles.sectionHead}>
            <h2 id="organisasi-judul">Organisasi Senior Resident</h2>
          </div>
          <p className={styles.intro}>{srOrganization.intro}</p>
          <InfoGrid items={srOrganization.items} />
        </div>
      </section>
    </main>
  );
}
