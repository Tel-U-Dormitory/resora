import Link from "next/link";
import { ContentPage } from "@/components/public-content/ui";
import { BuildingExplorer } from "@/components/site/building-explorer";
import { AerialStory, CloseUps } from "@/components/site/cinematic-sections";
import { HomeSection } from "@/components/site/home-section";
import { InfoGrid } from "@/components/site/info-grid";
import styles from "@/components/site/site.module.css";
import { dormLife, srOrganization } from "@/features/site-content/content";
import { seniorResidents } from "@/features/senior-residents/source.server";

export const metadata = { title: "Kehidupan Asrama" };

export const dynamic = "force-dynamic";

export default async function DormitoryPage() {
  const residents = await seniorResidents.list();
  const profileSlugs = [...new Set(residents.map((resident) => resident.buildingSlug))];

  return (
    <ContentPage title="Kehidupan asrama" cover="dormitory" intro="Lihat kawasan asrama dari udara, susuri jalur di antara gedung, atau langsung pilih gedung yang ingin kamu kenali." afterContent={
      <>
        <AerialStory />
        <CloseUps />
        <div className={styles.container}><BuildingExplorer profileSlugs={profileSlugs} /></div>
      </>
    }>
      <div className={styles.exploreLinks}>
        <Link href="#tur-foto" className={styles.sectionLink}>Mulai tur foto</Link>
        <Link href="#gedung" className={styles.sectionLink}>Pilih gedung</Link>
      </div>
      <HomeSection id="hunian" title="Hunian dan kehidupan bersama" contained={false}>
        <InfoGrid items={dormLife.items} />
      </HomeSection>
      <HomeSection id="organisasi" title="Organisasi Senior Resident" href="/senior-resident" linkLabel="Kenali Senior Resident" contained={false}>
        <p className={styles.intro}>{srOrganization.intro}</p>
        <InfoGrid items={srOrganization.items} />
      </HomeSection>
    </ContentPage>
  );
}
