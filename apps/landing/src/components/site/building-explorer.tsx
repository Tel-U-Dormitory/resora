"use client";

import Link from "next/link";
import { useState } from "react";
import { dormBuildings, dormitoryGuide } from "@/features/site-content/buildings";
import styles from "./cinematic.module.css";

export function BuildingExplorer({ profileSlugs }: { profileSlugs: readonly string[] }) {
  const [index, setIndex] = useState(0);
  const building = dormBuildings[index];

  return (
    <section id="gedung" className={styles.explorer} aria-labelledby="gedung-judul">
      <div>
        <h2 id="gedung-judul">Jelajahi gedung asrama</h2>
        <label htmlFor="pilih-gedung">Pilih salah satu dari {dormBuildings.length} gedung</label>
        <select id="pilih-gedung" value={index} onChange={(event) => setIndex(Number(event.target.value))}>
          {dormBuildings.map((item, position) => (
            <option key={item.slug} value={position}>{item.name} · {item.officialName}</option>
          ))}
        </select>
        <div className={styles.explorerControls}>
          <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>← Sebelumnya</button>
          <button type="button" disabled={index === dormBuildings.length - 1} onClick={() => setIndex(index + 1)}>Berikutnya →</button>
        </div>
      </div>
      <div className={styles.explorerResult} aria-live="polite" aria-atomic="true">
        <div key={building.slug} className={styles.explorerEntry}>
          <span>{building.campusCode} · Asrama {building.group}</span>
          <h3>{building.name} · {building.officialName}</h3>
          <p>Hunian mahasiswa Asrama {building.group} Telkom University. Foto khusus gedung ini belum tersedia.</p>
          {profileSlugs.includes(building.slug) && (
            <Link href={`/senior-resident?gedung=${encodeURIComponent(building.slug)}#profil`} prefetch={false}>
              Lihat Senior Resident {building.name}
            </Link>
          )}
        </div>
        <a className={styles.explorerSource} href={dormitoryGuide}>Panduan fasilitas Telkom University ↗</a>
      </div>
    </section>
  );
}
