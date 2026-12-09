// Preserve identifiers and neutralize spreadsheet formula prefixes.
export function csvCell(value: string | number | null, textIdentifier = false) {
	if (value === null) return "";
	const raw = String(value);
	const formulaProbe = Array.from(raw)
		.filter((char) => char.charCodeAt(0) > 31)
		.join("")
		.trimStart();
	const safe =
		textIdentifier || /^[=+\-@]/u.test(formulaProbe) || /^[\t\r\n]/u.test(raw)
			? `'${raw}`
			: raw;
	return `"${safe.replaceAll('"', '""')}"`;
}
