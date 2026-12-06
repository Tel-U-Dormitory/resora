import Link from "next/link";
import styles from "./site.module.css";

export type TabItem = { href: string; label: string; active: boolean };

export function CategoryTabs({ label, items, scroll = true }: { label: string; items: readonly TabItem[]; scroll?: boolean }) {
  return (
    <ul className={styles.chips} aria-label={label}>
      {items.map((item) => (
        <li key={item.href}>
          <Link
            href={item.href}
            prefetch={false}
            scroll={scroll}
            aria-current={item.active ? "page" : undefined}
            className={`${styles.chip} ${item.active ? styles.chipActive : ""}`}
          >
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}