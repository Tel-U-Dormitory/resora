"use client";

import * as React from "react";
import { ResoraShell } from "@/components/resora-shell";
import type { TrailItem } from "./resora-shell";

export type ShellConfig = {
	title?: string;
	trail?: readonly TrailItem[];
	hideBottomNav?: boolean;
};

type SetShell = (config: ShellConfig | null) => void;

const ShellContext = React.createContext<SetShell | null>(null);

/**
 * Shell (top bar, rail, bottom nav) dipasang SEKALI di layout akar dan tetap
 * hidup saat pindah halaman. Halaman hanya mendaftarkan judul/remahnya lewat
 * `useShell`; dulu tiap halaman merender shell sendiri sehingga navigasi
 * membongkar & membangun ulang seluruh shell (termasuk lensa WebGL) → macet.
 */
export function ShellHost({ children }: { children: React.ReactNode }) {
	const [config, setConfig] = React.useState<ShellConfig | null>(null);
	const set = React.useCallback<SetShell>((next) => {
		setConfig((prev) =>
			JSON.stringify(prev) === JSON.stringify(next) ? prev : next,
		);
	}, []);

	return (
		<ShellContext.Provider value={set}>
			{config ? <ResoraShell {...config}>{children}</ResoraShell> : children}
		</ShellContext.Provider>
	);
}

/** Daftarkan shell untuk halaman ini; `null` = tanpa shell (login, kamera). */
export function useShell(config: ShellConfig | null) {
	const set = React.useContext(ShellContext);
	const key = JSON.stringify(config);
	// biome-ignore lint/correctness/useExhaustiveDependencies: `key` mewakili isi config.
	React.useLayoutEffect(() => {
		if (!set) return;
		set(config);
		return () => set(null);
	}, [key, set]);
	return set !== null;
}
