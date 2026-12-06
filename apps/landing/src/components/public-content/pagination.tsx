import Link from "next/link";
import { lastPage } from "@/features/public-content/pagination";
import styles from "./content.module.css";

export function Pagination({ page, pageSize, total, href }: {
  page: number; pageSize: number; total: number; href: (page: number) => string;
}) {
  const pages = lastPage({ total, pageSize });
  if (pages <= 1) return null;
  return (
    <nav className={styles.pagination} aria-label="Navigasi halaman daftar">
      {page > 1 && <Link className={styles.back} prefetch={false} scroll={false} href={href(page - 1)}>Halaman sebelumnya</Link>}
      <p role="status" aria-atomic="true">Halaman {page} dari {pages}</p>
      {page < pages && <Link className={styles.back} prefetch={false} scroll={false} href={href(page + 1)}>Halaman berikutnya</Link>}
    </nav>
  );
}
