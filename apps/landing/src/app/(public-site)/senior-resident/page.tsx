import { ContentPage, ListFeedback } from "@/components/public-content/ui";
import { CategoryTabs } from "@/components/site/category-tabs";
import { InfoGrid } from "@/components/site/info-grid";
import styles from "@/components/site/site.module.css";
import { ResidentCard } from "@/features/senior-residents/resident-card";
import { seniorResidents } from "@/features/senior-residents/source.server";
import { srRoles } from "@/features/site-content/content";

export const metadata = {
  title: "Senior Resident",
  description: "Peran, tanggung jawab, dan profil Senior Resident Telkom University Dormitory per gedung.",
};
export const dynamic = "force-dynamic";

export default async function SeniorResidentPage({
  searchParams,
}: {
  searchParams: Promise<{ gedung?: string | string[] }>;
}) {
  const { gedung } = await searchParams;
  const buildings = await seniorResidents.buildings();
  const selected = buildings.find((building) => building.slug === (typeof gedung === "string" ? gedung : undefined));
  const residents = await seniorResidents.list(selected?.slug);

  const groups = (selected ? [selected] : buildings)
    .map((building) => ({ building, items: residents.filter((resident) => resident.buildingSlug === building.slug) }))
    .filter((group) => group.items.length > 0);

  return (
    <ContentPage title="Senior Resident" cover="residents" intro="Kenali peran Senior Resident dan temukan profil mereka berdasarkan gedung." shareable>
      <section aria-labelledby="peran">
        <div className={styles.sectionHead}>
          <h2 id="peran">Peran dan tanggung jawab</h2>
        </div>
        <p className={styles.intro}>{srRoles.intro}</p>
        <InfoGrid items={srRoles.items} />
      </section>

      <section id="profil" className={styles.stack} aria-labelledby="profil-judul">
        <div className={styles.sectionHead}>
          <h2 id="profil-judul">Profil per gedung</h2>
        </div>
        {buildings.length > 0 && (
          <CategoryTabs
            label="Pilih gedung"
            items={[
              { href: "/senior-resident#profil", label: "Semua gedung", active: !selected },
              ...buildings.map((building) => ({
                href: `/senior-resident?gedung=${encodeURIComponent(building.slug)}#profil`,
                label: building.name,
                active: building.slug === selected?.slug,
              })),
            ]}
          />
        )}

        {groups.length ? (
          groups.map(({ building, items }) => (
            <section key={building.slug} className={styles.group} aria-labelledby={`gedung-${building.slug}`}>
              <h2 id={`gedung-${building.slug}`}>{building.name}</h2>
              <ul className={styles.srGrid}>
                {items.map((resident) => <li key={resident.slug}><ResidentCard resident={resident} /></li>)}
              </ul>
            </section>
          ))
        ) : <ListFeedback message="Belum ada profil Senior Resident yang dipublikasikan." />}
      </section>
    </ContentPage>
  );
}
