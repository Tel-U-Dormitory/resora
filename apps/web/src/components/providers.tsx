"use client";

import { ToastProvider } from "@resora/ui/components/toast";
import { runThemeReveal } from "@resora/ui/motion";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { flushSync } from "react-dom";
import { type ResolvedAccess, resolveAccess } from "@/lib/rbac";
import { queryClient, trpc } from "@/utils/trpc";

export type ThemeMode = "light" | "dark";

interface ThemeContextValue {
	theme: ThemeMode;
	liteMode: boolean;
	setTheme: (theme: ThemeMode, origin?: { x: number; y: number }) => void;
	setLiteMode: (enabled: boolean) => void;
}

const ThemeContext = React.createContext<ThemeContextValue>({
	theme: "light",
	liteMode: false,
	setTheme: () => undefined,
	setLiteMode: () => undefined,
});

function ThemeStateProvider({ children }: { children: React.ReactNode }) {
	const [theme, setThemeState] = React.useState<ThemeMode>("light");
	const [liteMode, setLiteModeState] = React.useState(false);

	React.useEffect(() => {
		const savedTheme = window.localStorage.getItem("resora-theme");
		const savedLite = window.localStorage.getItem("resora-lite");
		if (savedTheme === "dark" || savedTheme === "light") {
			setThemeState(savedTheme);
		}
		if (savedLite === "true") {
			setLiteModeState(true);
		}
	}, []);

	React.useEffect(() => {
		const root = document.documentElement;
		root.classList.toggle("dark", theme === "dark");
		root.dataset.theme = theme;
		window.localStorage.setItem("resora-theme", theme);
	}, [theme]);

	React.useEffect(() => {
		const root = document.documentElement;
		root.classList.toggle("lite", liteMode);
		root.dataset.lite = liteMode ? "true" : "false";
		window.localStorage.setItem("resora-lite", String(liteMode));
	}, [liteMode]);

	const setTheme = React.useCallback(
		(next: ThemeMode, origin?: { x: number; y: number }) => {
			if (next === theme) return;
			runThemeReveal(() => {
				const root = document.documentElement;
				root.classList.toggle("dark", next === "dark");
				root.dataset.theme = next;
				flushSync(() => {
					setThemeState(next);
				});
			}, origin);
		},
		[theme],
	);

	const value = React.useMemo<ThemeContextValue>(
		() => ({
			theme,
			liteMode,
			setTheme,
			setLiteMode: setLiteModeState,
		}),
		[theme, liteMode, setTheme],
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
		<SessionContext.Provider value={value}>
			{children}
		</SessionContext.Provider>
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
				</ToastProvider>
			</ThemeStateProvider>
		</QueryClientProvider>
	);
}
