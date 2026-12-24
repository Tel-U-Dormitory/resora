"use client";

import { FotoOrangProvider } from "@resora/ui/components/foto-orang";
import { runThemeReveal } from "@resora/ui/motion";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { flushSync } from "react-dom";
import { PwaLapisan } from "@/components/pwa";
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

interface SessionContextValue {
	access: ResolvedAccess;
	isLoading: boolean;
	/** Sesi belum diketahui karena server tidak terjangkau; bukan berarti sudah keluar. */
	terputus: boolean;
	refetch: () => Promise<{ data?: ResolvedAccess["session"] }>;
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
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute("content", resolved === "dark" ? "#170c0f" : "#fdf1ef");
}

/** Keterangan perangkat yang hanya ada di sebagian peramban. */
type NavigatorPerangkat = Navigator & {
	deviceMemory?: number;
	connection?: { saveData?: boolean };
};

const KUNCI_UKUR = "resora-lite-ukur";

/**
 * Alasan mode otomatis menyalakan mode ringan, atau null bila perangkatnya mampu.
 * Spek dibaca lebih dulu; perangkat yang tidak menyebutkan speknya dinilai dari kelancaran gambarnya (`ukurKelancaran`).
 */
export function alasanRingan() {
	const {
		deviceMemory: ram = Number.POSITIVE_INFINITY,
		hardwareConcurrency: inti,
		connection,
	} = navigator as NavigatorPerangkat;
	if (connection?.saveData) return "Hemat data sedang menyala";
	if (ram <= 2 || inti <= 2 || (ram <= 4 && inti <= 4))
		return "Menyesuaikan spek perangkatmu";
	if (Number(localStorage.getItem(KUNCI_UKUR)) > Date.now())
		return "Animasinya bikin perangkatmu ngos-ngosan";
	return null;
}

const isWeakDevice = () => alasanRingan() !== null;

/** Dua kali berturut-turut tersendat (di bawah ±40 bingkai per detik) = berat. Hasilnya berlaku 7 hari, lalu diukur lagi. */
function ukurKelancaran(berat: () => void) {
	let berhenti = false;
	let pewaktu: ReturnType<typeof setTimeout>;
	const sampel = () =>
		new Promise<number | null>((selesai) => {
			const jarak: number[] = [];
			let lalu = 0;
			const bingkai = (t: number) => {
				if (berhenti || document.hidden) return selesai(null);
				if (lalu) jarak.push(t - lalu);
				lalu = t;
				if (jarak.length < 60) requestAnimationFrame(bingkai);
				else selesai(jarak.sort((a, b) => a - b)[30] ?? null);
			};
			requestAnimationFrame(bingkai);
		});
	const ukur = async (sisa: number) => {
		if (((await sampel()) ?? 0) <= 24 || berhenti) return;
		if (sisa === 0) {
			localStorage.setItem(KUNCI_UKUR, String(Date.now() + 7 * 86_400_000));
			return berat();
		}
		pewaktu = setTimeout(() => ukur(sisa - 1), 5000);
	};
	// Saat baru dibuka, perangkat apa pun wajar tersendat.
	pewaktu = setTimeout(() => ukur(1), 6000);
	return () => {
		berhenti = true;
		clearTimeout(pewaktu);
	};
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
		const terapkan = () => {
			const active = resolveEffectiveLite(litePreference);
			setLiteMode(active);
			const root = document.documentElement;
			root.classList.toggle("lite", active);
			root.dataset.lite = active ? "true" : "false";
			return active;
		};
		if (!terapkan() && litePreference === "auto")
			return ukurKelancaran(terapkan);
	}, [litePreference]);
	const setTheme = React.useCallback(
		(next: ThemePreference, origin?: { x: number; y: number }) => {
			if (next === theme) return;
			window.localStorage.setItem("resora-theme", next);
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
	const setLitePreference = React.useCallback((pref: LiteModePreference) => {
		window.localStorage.setItem("resora-lite", pref);
		setLitePreferenceState(pref);
	}, []);
	const value = React.useMemo<ThemeContextValue>(
		() => ({
			theme,
			resolvedTheme,
			litePreference,
			liteMode,
			setTheme,
			setLitePreference,
		}),
		[
			theme,
			resolvedTheme,
			litePreference,
			liteMode,
			setTheme,
			setLitePreference,
		],
	);
	return (
		<ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
	);
}

export function useThemeSettings() {
	return React.useContext(ThemeContext);
}

const SessionContext = React.createContext<SessionContextValue>({
	access: resolveAccess(null),
	isLoading: true,
	terputus: false,
	refetch: async () => ({}),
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

	const terputus = sessionQuery.data === undefined && !sessionQuery.isFetching;

	const value = React.useMemo<SessionContextValue>(
		() => ({
			access,
			isLoading: sessionQuery.isLoading,
			terputus,
			refetch: sessionQuery.refetch,
		}),
		[access, sessionQuery.isLoading, terputus, sessionQuery.refetch],
	);

	return (
		<SessionContext.Provider value={value}>{children}</SessionContext.Provider>
	);
}

const TANPA_FOTO: Record<string, string> = {};

/** Mengisi foto semua orang untuk `Avatar`, sekali untuk seluruh aplikasi. */
function FotoProvider({ children }: { children: React.ReactNode }) {
	const { access } = useAccess();
	const { data } = useQuery({
		...trpc.identity.profilePhotos.queryOptions(),
		enabled: access.authenticated,
		retry: false,
		staleTime: 5 * 60_000,
	});
	return (
		<FotoOrangProvider value={(access.authenticated && data) || TANPA_FOTO}>
			{children}
		</FotoOrangProvider>
	);
}

export function useAccess() {
	return React.useContext(SessionContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
	return (
		<QueryClientProvider client={queryClient}>
			<ThemeStateProvider>
				<SessionProvider>
					<FotoProvider>
						{children}
						<PwaLapisan />
					</FotoProvider>
				</SessionProvider>
				<ResoraToaster />
			</ThemeStateProvider>
		</QueryClientProvider>
	);
}
