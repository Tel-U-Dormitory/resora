/** Calendar date in Asia/Jakarta (UTC+7, no DST) as YYYY-MM-DD. */
export function jakartaDate(value: Date) {
	return new Date(value.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}
