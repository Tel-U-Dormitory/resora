"use client";

import type { CSSProperties } from "react";
import type { DashboardMode } from "./dashboard.contracts";
import { useDashboardPreview } from "./dashboard-preview-context";

const modes: Array<{ id: DashboardMode; label: string }> = [
	{ id: "personal", label: "Personal" },
	{ id: "management", label: "Manajemen" },
];

// Segmented control with a sliding coral indicator (Android-style). On desktop
// the same choice lives in the side menu, so this hides while the menu is open.
export function DashboardModeTabs() {
	const { canManage, previewMode, setPreviewMode } = useDashboardPreview();
	if (!canManage) return null;
	const index = modes.findIndex((mode) => mode.id === previewMode);
	return (
		<div
			role="tablist"
			aria-label="Cakupan ringkasan"
			className="resora-mode-tabs resora-subnav-tabs"
			style={{ "--active-index": Math.max(0, index) } as CSSProperties}
		>
			<span className="resora-mode-indicator" aria-hidden="true" />
			{modes.map((mode) => (
				<button
					key={mode.id}
					type="button"
					role="tab"
					aria-selected={mode.id === previewMode}
					tabIndex={mode.id === previewMode ? 0 : -1}
					className="resora-mode-tab"
					onClick={() => setPreviewMode(mode.id)}
					onKeyDown={(event) => {
						if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
						event.preventDefault();
						const next = modes[(index + 1) % modes.length];
						if (next) setPreviewMode(next.id);
					}}
				>
					{mode.label}
				</button>
			))}
		</div>
	);
}
