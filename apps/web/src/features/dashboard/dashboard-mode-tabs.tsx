"use client";

import { ChipTabs } from "@/components/native/chip-tabs";
import type { DashboardMode } from "./dashboard.contracts";
import { useDashboardPreview } from "./dashboard-preview-context";

const modes: Array<{ value: DashboardMode; label: string }> = [
	{ value: "personal", label: "Personal" },
	{ value: "management", label: "Manajemen" },
];

// Below 1200px only: on desktop the same choice lives in the side menu, so this
// hides while the menu is open. Sticky on phones (see workspace-mobile.css).
export function DashboardModeTabs() {
	const { canManage, previewMode, setPreviewMode } = useDashboardPreview();
	if (!canManage) return null;
	return (
		<ChipTabs
			label="Cakupan ringkasan"
			className="resora-subnav-tabs resora-mode-sticky"
			fullWidth
			value={previewMode}
			onValueChange={setPreviewMode}
			options={modes}
		/>
	);
}
