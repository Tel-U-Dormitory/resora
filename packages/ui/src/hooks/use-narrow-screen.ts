"use client";

import * as React from "react";

const QUERY = "(max-width: 479px)";

function subscribe(onChange: () => void) {
	const media = window.matchMedia(QUERY);
	media.addEventListener("change", onChange);
	return () => media.removeEventListener("change", onChange);
}

/** HP sempit (< 480 px): dipakai untuk label pendek di segmen & pil. */
export function useNarrowScreen() {
	return React.useSyncExternalStore(
		subscribe,
		() => window.matchMedia(QUERY).matches,
		() => false,
	);
}
