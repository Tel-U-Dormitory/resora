import { z } from "zod";

function hasForbiddenControls(value: string) {
	return [...value].some((character) => {
		const code = character.codePointAt(0) ?? 0;
		return (code < 32 && ![9, 10, 13].includes(code)) || code === 127;
	});
}

/** Teks polos yang sudah dirapikan; `multiline` mengizinkan baris baru. */
export function plainText(minimum: number, maximum: number, multiline = false) {
	return z
		.string()
		.trim()
		.min(minimum)
		.max(maximum)
		.refine(
			(value) =>
				!hasForbiddenControls(value) && (multiline || !/[\r\n\t]/.test(value)),
			"TEKS_TIDAK_VALID",
		);
}
