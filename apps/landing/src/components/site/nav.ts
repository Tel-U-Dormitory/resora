// Navigasi utama website publik. Tidak ada tautan login RESORA (FR-WEB-013 Rejected).
// Pengumuman tersedia sebagai kategori di /berita.
export const siteNav = [
  { href: "/", label: "Beranda" },
  { href: "/senior-resident", label: "Senior Resident" },
  { href: "/events", label: "Kegiatan" },
  { href: "/berita", label: "Berita" },
  { href: "/prestasi", label: "Prestasi" },
] as const;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
