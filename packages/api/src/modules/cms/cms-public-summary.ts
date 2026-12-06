// Presentation fallback only; never rewrites editorial data or publication rules.
export function publicCmsSummary(row: {
	section: string;
	category: string | null;
	summary: string | null;
	announcementBody: string | null;
}) {
	if (row.summary !== null) return row.summary;
	if (row.section !== "ARTIKEL" || row.category !== "PENGUMUMAN") return null;
	const characters = Array.from(
		(row.announcementBody ?? "").replace(/\s+/gu, " ").trim(),
	);
	return characters.length > 400
		? `${characters.slice(0, 399).join("")}…`
		: characters.join("");
}
