"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

// Optimistic navigation: a tapped destination is shown as current right away,
// while the router is still fetching the page. The real location takes over as
// soon as it changes, or after a timeout if the navigation never completes.

let intent: string | null = null;
// Where the navigation started; the intent ends once the location differs.
let origin = "";
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => {
	for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

function setIntent(next: string | null) {
	if (intent === next) return;
	intent = next;
	clearTimeout(timer);
	if (next) timer = setTimeout(() => setIntent(null), 10_000);
	emit();
}

/** Call when a client-side navigation to `href` starts. */
export function markNavigation(href: string) {
	origin = `${window.location.pathname}?${window.location.search.slice(1)}`;
	setIntent(href);
}

/** The location the user is going to, or the current one when idle. */
export function useNavLocation() {
	const pathname = usePathname() ?? "";
	const params = useSearchParams();
	const pending = useSyncExternalStore(
		subscribe,
		() => intent,
		() => null,
	);
	const current = `${pathname}?${params?.toString() ?? ""}`;
	useEffect(() => {
		// The router reached a new location: the intent is fulfilled.
		if (current !== origin) setIntent(null);
	}, [current]);
	if (!pending) return { pathname, params: new URLSearchParams(params ?? "") };
	const url = new URL(pending, "http://local");
	return { pathname: url.pathname, params: url.searchParams };
}
