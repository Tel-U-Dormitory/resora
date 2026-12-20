"use client";

import { ToastProvider } from "@resora/ui/components/toast";
import { runThemeReveal } from "@resora/ui/motion";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { flushSync } from "react-dom";
import { ResoraToaster } from "@/components/resora-toaster";
import { type ResolvedAccess, resolveAccess } from "@/lib/rbac";
import { queryClient, trpc } from "@/utils/trpc";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedThemeMode = "light" | "dark";
export type LiteModePreference = "auto" | "on" | "off";

interface ThemeContextValue {
	/** User preference: Terang / Gelap / Sistem */
	theme: ThemePreference;
	/** Effective active theme resolved against OS preference */
	resolvedTheme: ResolvedThemeMode;
	/** User preference: Otomatis / Nyala / Mati */
	litePreference: LiteModePreference;
	/** Effective active lite mode */
	liteMode: boolean;
	setTheme: (theme: ThemePreference, origin?: { x: number; y: number }) => void;
	setLitePreference: (pref: LiteModePreference) => void;
}

const ThemeContext = React.createContext<ThemeContextValue>({
	theme: "light",
	resolvedTheme: "light",
	litePreference: "auto",
	liteMode: false,
	setTheme: () => undefined,
	setLitePreference: () => undefined,
});

function resolveEffectiveTheme(pref: ThemePreference): ResolvedThemeMode {
	if (pref === "light" || pref === "dark") return pref;
	if (typeof window === "undefined" || !window.matchMedia) return "light";
	return window.matchMedia("(prefers-color-scheme: dark)").matches
		? "dark"
		: "light";
}

function applyResolvedThemeDom(resolved: ResolvedThemeMode) {
	const root = document.documentElement;
	root.classList.toggle("dark", resolved === "dark");
	root.dataset.theme = resolved;
}

/** Perangkat lemah (RAM ≤2 GB, ≤4 inti, atau Save-Data): otomatis aktif saat mode `auto`. */
function isWeakDevice() {
	if (typeof navigator === "undefined") return false;
	const nav = navigator as Navigator & {
		deviceMemory?: number;
		connection?: { saveData?: boolean };
	};
	return (
		(nav.deviceMemory !== undefined && nav.deviceMemory <= 2) ||
		(nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 4) ||
		nav.connection?.saveData === true
	);
}

function resolveEffectiveLite(pref: LiteModePreference): boolean {
	if (pref === "on") return true;
	if (pref === "off") return false;
	return isWeakDevice();
}

function parseSavedLite(raw: string | null): LiteModePreference {
	if (raw === "auto" || raw === "on" || raw === "off") return raw;
	if (raw === "true") return "on";
	if (raw === "false") return "off";
	return "auto";
}

function ThemeStateProvider({ children }: { children: React.ReactNode }) {
	const [theme, setThemeState] = React.useState<ThemePreference>("light");
	const [resolvedTheme, setResolvedTheme] =
		React.useState<ResolvedThemeMode>("light");
	const [litePreference, setLitePreferenceState] =
		React.useState<LiteModePreference>("auto");
	const [liteMode, setLiteMode] = React.useState(false);

	React.useEffect(() => {
		const savedTheme = window.localStorage.getItem("resora-theme");
		const savedLite = parseSavedLite(
			window.localStorage.getItem("resora-lite"),
		);
		if (
			savedTheme === "dark" ||
			savedTheme === "light" ||
			savedTheme === "system"
		) {
			setThemeState(savedTheme);
			const eff = resolveEffectiveTheme(savedTheme);
			setResolvedTheme(eff);
			applyResolvedThemeDom(eff);
		}
		setLitePreferenceState(savedLite);
		setLiteMode(resolveEffectiveLite(savedLite));
	}, []);

	React.useEffect(() => {
		const eff = resolveEffectiveTheme(theme);
		setResolvedTheme(eff);
		applyResolvedThemeDom(eff);
		window.localStorage.setItem("resora-theme", theme);

		if (theme !== "system" || !window.matchMedia) return;
		const mq = window.matchMedia("(prefers-color-scheme: dark)");
		const onChange = () => {
			const nextEff = mq.matches ? "dark" : "light";
			setResolvedTheme(nextEff);
			applyResolvedThemeDom(nextEff);
		};
		mq.addEventListener("change", onChange);
		return () => mq.removeEventListener("change", onChange);
	}, [theme]);

	React.useEffect(() => {
		const active = resolveEffectiveLite(litePreference);
		setLiteMode(active);
		const root = document.documentElement;
		root.classList.toggle("lite", active);
		root.dataset.lite = active ? "true" : "false";
		window.localStorage.setItem("resora-lite", litePreference);
	}, [litePreference]);

	const setTheme = React.useCallback(
		(next: ThemePreference, origin?: { x: number; y: number }) => {
			if (next === theme) return;
			const nextEff = resolveEffectiveTheme(next);
			if (nextEff === resolvedTheme) {
				setThemeState(next);
				return;
			}
			runThemeReveal(() => {
				applyResolvedThemeDom(nextEff);
				flushSync(() => {
					setThemeState(next);
					setResolvedTheme(nextEff);
				});
			}, origin);
		},
		[resolvedTheme, theme],
	);

	const value = React.useMemo<ThemeContextValue>(
		() => ({
			theme,
			resolvedTheme,
			litePreference,
			liteMode,
			setTheme,
			setLitePreference: setLitePreferenceState,
		}),
		[theme, resolvedTheme, litePreference, liteMode, setTheme],
	);

	return (
		<ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
	);
}

export function useThemeSettings() {
	return React.useContext(ThemeContext);
}

interface SessionContextValue {
	access: ResolvedAccess;
	isLoading: boolean;
	refetch: () => Promise<unknown>;
}

const SessionContext = React.createContext<SessionContextValue>({
	access: resolveAccess(null),
	isLoading: true,
	refetch: async () => undefined,
});

function SessionProvider({ children }: { children: React.ReactNode }) {
	const sessionQuery = useQuery({
		...trpc.identity.session.queryOptions(),
		retry: false,
		staleTime: 0,
	});

	const access = React.useMemo(
		() => resolveAccess(sessionQuery.data ?? null),
		[sessionQuery.data],
	);

	const value = React.useMemo<SessionContextValue>(
		() => ({
			access,
			isLoading: sessionQuery.isLoading,
			refetch: sessionQuery.refetch,
		}),
		[access, sessionQuery.isLoading, sessionQuery.refetch],
	);

	return (
		<SessionContext.Provider value={value}>{children}</SessionContext.Provider>
	);
}

export function useAccess() {
	return React.useContext(SessionContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
	return (
		<QueryClientProvider client={queryClient}>
			<ThemeStateProvider>
				<ToastProvider>
					<SessionProvider>{children}</SessionProvider>
					<ResoraToaster />
				</ToastProvider>
			</ThemeStateProvider>
		</QueryClientProvider>
	);
}
