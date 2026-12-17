import { NavTabs } from "@/components/native/chip-tabs";

const sections = [
	{ id: "active", label: "Laporan aktif", href: "/violations" },
	{ id: "deleted", label: "Riwayat hapus", href: "/violations/history" },
	{ id: "dashboard", label: "Rekap", href: "/violations/dashboard" },
] as const;

/**
 * Tab-style links between the violations screens. Below 1200px only: the
 * desktop menu already lists the same destinations as nested items.
 */
export function ViolationsSectionNav({
	current,
}: {
	current: (typeof sections)[number]["id"];
}) {
	return (
		<div data-compact-only="">
			<NavTabs
				label="Bagian pelanggaran"
				current={sections.find((section) => section.id === current)?.href}
				items={sections}
			/>
		</div>
	);
}
