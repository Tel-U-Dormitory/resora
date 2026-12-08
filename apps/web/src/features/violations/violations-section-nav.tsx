import Link from "next/link";

const sections = [
	{ id: "active", label: "Laporan aktif", href: "/violations" },
	{ id: "deleted", label: "Riwayat hapus", href: "/violations/history" },
	{ id: "dashboard", label: "Rekap", href: "/violations/dashboard" },
] as const;

/**
 * Segmented links between the violations screens. Below 1200px only: the
 * desktop menu already lists the same destinations as nested items.
 */
export function ViolationsSectionNav({
	current,
}: {
	current: (typeof sections)[number]["id"];
}) {
	return (
		<nav
			aria-label="Bagian pelanggaran"
			className="n-segmented"
			data-compact-only=""
		>
			{sections.map((section) => (
				<Link
					key={section.id}
					href={section.href}
					className="n-segment focus-ring"
					aria-current={section.id === current ? "page" : undefined}
				>
					<span className="truncate">{section.label}</span>
				</Link>
			))}
		</nav>
	);
}
