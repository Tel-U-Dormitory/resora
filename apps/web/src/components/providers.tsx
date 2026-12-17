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

interface ThemeContextValue {
	/** User preference: Terang / Gelap / Sistem */
	theme: ThemePreference;
	/** Effective active theme resolved against OS preference */
	resolvedTheme: ResolvedThemeMode;
	liteMode: boolean;
	setTheme: (theme: ThemePreference, origin?: { x: number; y: number }) => void;
	setLiteMode: (enabled: boolean) => void;
}

const ThemeContext = React.createContext<ThemeContextValue>({
	theme: "light",
	resolvedTheme: "light",
	liteMode: false,
	setTheme: () => undefined,
	setLiteMode: () => undefined,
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

function ThemeStateProvider({ children }: { children: React.ReactNode }) {
	const [theme, setThemeState] = React.useState<ThemePreference>("light");
	const [resolvedTheme, setResolvedTheme] =
		React.useState<ResolvedThemeMode>("light");
	const [liteMode, setLiteModeState] = React.useState(false);

	React.useEffect(() => {
		const savedTheme = window.localStorage.getItem("resora-theme");
		const savedLite = window.localStorage.getItem("resora-lite");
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
		if (savedLite === "true") {
			setLiteModeState(true);
		}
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
		const root = document.documentElement;
		root.classList.toggle("lite", liteMode);
		root.dataset.lite = liteMode ? "true" : "false";
		window.localStorage.setItem("resora-lite", String(liteMode));
	}, [liteMode]);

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
			liteMode,
			setTheme,
			setLiteMode: setLiteModeState,
		}),
		[theme, resolvedTheme, liteMode, setTheme],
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
