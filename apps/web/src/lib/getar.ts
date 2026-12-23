/** Getaran singkat sebagai umpan balik sentuhan. */
export function getar(pola: number | number[] = 8) {
	if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
		navigator.vibrate?.(pola);
}
