"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

// Page-level sub-navigation registry. A module registers its tabs; the desktop
// menu renders them as nested items under the active destination. The active
// tab always lives in the URL so menu links, back/forward and refresh agree.

export type SubnavItem = { id: string; label: string; href: string };
type SubnavState = { owner: string; items: SubnavItem[]; active: string };

let state: SubnavState | null = null;
const listeners = new Set<() => void>();
const emit = () => {
	for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

export function usePageSubnavState() {
	return useSyncExternalStore(
		subscribe,
		() => state,
		() => null,
	);
}

export function usePageSubnav(
	owner: string,
	items: Array<{ id: string; label: string }>,
	active: string,
	param = "tab",
) {
	const pathname = usePathname();
	const key = JSON.stringify(items);
	useEffect(() => {
		const parsed = JSON.parse(key) as Array<{ id: string; label: string }>;
		state = {
			owner,
			active,
			items: parsed.map((item) => ({
				...item,
				href: `${pathname ?? ""}?${param}=${encodeURIComponent(item.id)}`,
			})),
		};
		emit();
	}, [owner, key, active, pathname, param]);
	useEffect(
		() => () => {
			if (state?.owner === owner) {
				state = null;
				emit();
			}
		},
		[owner],
	);
}

/** Reads a tab id from the URL and writes changes back with history.replaceState.
 * The App Router does not always re-render useSearchParams after replaceState,
 * so the chosen tab is also held locally; a real navigation (e.g. a menu link)
 * that changes the parameter takes precedence again. */
export function useUrlTab<T extends string>(
	allowed: readonly T[],
	fallback: T,
	param = "tab",
): [T, (next: T) => void] {
	const params = useSearchParams();
	const raw = params?.get(param) ?? null;
	const [local, setLocal] = useState<{ raw: string | null; value: T } | null>(
		null,
	);
	const fromUrl =
		raw && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
	// Ignore the local choice once the URL parameter changed by navigation.
	const value =
		local &&
		local.raw === raw &&
		(allowed as readonly string[]).includes(local.value)
			? local.value
			: fromUrl;
	const setValue = useCallback(
		(next: T) => {
			setLocal({ raw, value: next });
			const url = new URL(window.location.href);
			url.searchParams.set(param, next);
			window.history.replaceState(
				window.history.state,
				"",
				`${url.pathname}${url.search}${url.hash}`,
			);
		},
		[param, raw],
	);
	return [value, setValue];
}
