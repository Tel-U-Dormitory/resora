import { redirect } from "next/navigation";
import { Pagination } from "@/components/public-content/pagination";
import { ContentDate, ContentPage, ListFeedback } from "@/components/public-content/ui";
import styles from "@/components/public-content/content.module.css";
import { CategoryTabs } from "@/components/site/category-tabs";
import { NewsCard } from "@/features/news/news-card";
import { announcements, news } from "@/features/public-content/source.server";
import { lastPage, pageHref, readPage } from "@/features/public-content/pagination";

export const metadata = { title: "Berita dan Pengumuman" };
export const dynamic = "force-dynamic";

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string | string[]; page?: string | string[] }>;
}) {
  const { kategori, page: requestedPage } = await searchParams;
  const active = kategori === "pengumuman" ? "pengumuman" : "berita";
  const page = readPage(requestedPage);
  const category = active === "pengumuman" ? active : undefined;
  const result = active === "berita"
    ? { kind: "berita" as const, ...await news.list({ page }) }
    : { kind: "pengumuman" as const, ...await announcements.list({ page }) };
  if (page > lastPage(result)) redirect(pageHref("/berita", lastPage(result), category));

  return (
    <ContentPage title="Berita dan Pengumuman" cover="news" intro="Ikuti kabar, dokumentasi, dan pengumuman resmi dari asrama.">
      <CategoryTabs
        label="Kategori"
        scroll={false}
        items={[
          { href: "/berita", label: "Berita", active: active === "berita" },
          { href: "/berita?kategori=pengumuman", label: "Pengumuman", active: active === "pengumuman" },
        ]}
      />

      {result.kind === "berita" ? (
        result.items.length ? (
          <ul className={styles.grid}>
            {result.items.map((article) => <li key={article.slug}><NewsCard article={article} /></li>)}
          </ul>
        ) : <ListFeedback message="Belum ada berita yang diterbitkan." />
      ) : result.items.length ? (
        <ul className={styles.list}>
          {result.items.map((item) => (
            <li key={item.slug} className={styles.card}>
              <ContentDate value={item.publishedAt} />
              <h2>{item.title}</h2>
              <p>{item.summary}</p>
            </li>
          ))}
        </ul>
      ) : <ListFeedback message="Belum ada pengumuman resmi yang diterbitkan." />}
      <Pagination {...result} href={(target) => pageHref("/berita", target, category)} />
    </ContentPage>
  );
}
