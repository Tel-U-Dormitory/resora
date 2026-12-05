"use client";

import {
	createContext,
	type ReactNode,
	useContext,
	useSyncExternalStore,
} from "react";
import { usePageSubnav, useUrlTab } from "@/components/page-subnav";
import type {
	DashboardFixture,
	DashboardMode,
	DashboardScenarios,
} from "./dashboard.contracts";

type DashboardPreviewValue = {
	fixture: DashboardFixture | null;
	previewMode: DashboardMode;
	setPreviewMode: (mode: DashboardMode) => void;
	canManage: boolean;
	identityKey: string;
	simulateRequests: boolean;
	scenarios: DashboardScenarios;
};

const DashboardPreviewContext = createContext<DashboardPreviewValue>({
	fixture: null,
	previewMode: "personal",
	setPreviewMode: () => {},
	canManage: false,
	identityKey: "preview",
	simulateRequests: false,
	scenarios: {},
});

function subscribeConnection(change: () => void) {
	window.addEventListener("online", change);
	window.addEventListener("offline", change);
	return () => {
		window.removeEventListener("online", change);
		window.removeEventListener("offline", change);
	};
}
const connectionSnapshot = () => navigator.onLine;
const serverConnectionSnapshot = () => true;

export function DashboardPreviewProvider({
	fixtures,
	canManage,
	initialMode,
	children,
	identityKey = "preview",
	simulateRequests = false,
	scenarios = {},
}: {
	fixtures: Partial<Record<DashboardMode, DashboardFixture>> | null;
	canManage: boolean;
	initialMode: DashboardMode;
	children: ReactNode;
	identityKey?: string;
	simulateRequests?: boolean;
	scenarios?: DashboardScenarios;
}) {
	const online = useSyncExternalStore(
		subscribeConnection,
		connectionSnapshot,
		serverConnectionSnapshot,
	);
	const [selectedMode, setPreviewMode] = useUrlTab<DashboardMode>(
		canManage ? ["personal", "management"] : ["personal"],
		initialMode === "management" && !canManage ? "personal" : initialMode,
		"mode",
	);
	const previewMode = canManage ? selectedMode : "personal";
	const selectMode = (mode: DashboardMode) => {
		if (mode === "personal" || canManage) setPreviewMode(mode);
	};
	usePageSubnav(
		"dashboard",
		canManage
			? [
					{ id: "personal", label: "Ringkasan personal" },
					{ id: "management", label: "Ringkasan manajemen" },
				]
			: [],
		previewMode,
		"mode",
	);
	const fixture = fixtures?.[previewMode] ?? null;

	return (
		<DashboardPreviewContext.Provider
			value={{
				fixture,
				previewMode,
				setPreviewMode: selectMode,
				canManage,
				identityKey,
				simulateRequests: simulateRequests && fixtures !== null,
				scenarios,
			}}
		>
			{!online && (
				<p
					role="status"
					className="rounded-xl border border-border bg-surface p-4 text-body"
				>
					Kamu sedang offline. Informasi yang sudah dimuat bisa belum terbaru.
					Sambungkan internet untuk memperbarui.
				</p>
			)}
			<div className="resora-dashboard-layout">{children}</div>
		</DashboardPreviewContext.Provider>
	);
}

export function useDashboardPreview() {
	return useContext(DashboardPreviewContext);
}
