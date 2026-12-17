"use client";

import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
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

/** Reads a tab id from the URL and writes changes back with router.replace.
 * The chosen tab is held locally only until the router reports the new URL,
 * so the highlight moves on click without waiting for the server. Because the
 * router itself owns the URL, a later menu link to any tab (including the one
 * the page first loaded on) is always a real navigation and wins. */
export function useUrlTab<T extends string>(
	allowed: readonly T[],
	fallback: T,
	param = "tab",
): [T, (next: T) => void] {
	const router = useRouter();
	const params = useSearchParams();
	const raw = params?.get(param) ?? null;
	const [local, setLocal] = useState<T | null>(null);
	const fromUrl =
		raw && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
	// The router reached a new URL: the optimistic choice has served its purpose.
	// biome-ignore lint/correctness/useExhaustiveDependencies: reset only when the URL parameter changes
	useEffect(() => {
		setLocal(null);
	}, [raw]);
	const value =
		local && (allowed as readonly string[]).includes(local) ? local : fromUrl;
	const setValue = useCallback(
		(next: T) => {
			setLocal(next);
			const url = new URL(window.location.href);
			url.searchParams.set(param, next);
			router.replace(`${url.pathname}${url.search}${url.hash}` as Route, {
				scroll: false,
			});
		},
		[param, router],
	);
	return [value, setValue];
}
