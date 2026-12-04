export function formatAppVersion(rawVersion: string | undefined) {
	const trimmed = rawVersion?.trim();
	if (!trimmed) return "v1.2.2";
	return /^v/i.test(trimmed) ? `v${trimmed.slice(1)}` : `v${trimmed}`;
}
