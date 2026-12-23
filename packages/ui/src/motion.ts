/**
 * Single-source motion library for RESORA UI.
 * Values aligned 1:1 with live EISD Practicum CSS & 05-Visual-Design-Specification.md §9.
 */

export const RS_DURATION_MS = {
	press: 90,
	instant: 120,
	fast: 180,
	flyout: 200,
	base: 240,
	scrim: 240,
	exit: 260,
	slow: 340,
	settle: 360,
	popup: 380,
	enter: 480,
	theme: 620,
	skeleton: 1400,
	toastAutoDismiss: 10000,
	toastActionAutoDismiss: 20000,
	successFeedback: 1500,
} as const;

export function isLiteModeActive(): boolean {
	if (typeof document === "undefined") return false;
	return (
		document.documentElement.classList.contains("lite") ||
		document.documentElement.dataset.lite === "true"
	);
}

export function prefersReducedMotion(): boolean {
	if (typeof window === "undefined" || !window.matchMedia) return false;
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let activeThemeTransitionToken = 0;

/**
 * Triggers EISD-style circular View Transition theme reveal when supported
 * and when neither Mode ringan nor prefers-reduced-motion is active.
 */
export function runThemeReveal(
	applyTheme: () => void,
	origin?: { x: number; y: number },
): void {
	if (typeof document === "undefined") {
		applyTheme();
		return;
	}
	const doc = document as Document & {
		startViewTransition?: (cb: () => void) => { finished?: Promise<unknown> };
	};
	if (
		isLiteModeActive() ||
		prefersReducedMotion() ||
		typeof doc.startViewTransition !== "function"
	) {
		applyTheme();
		return;
	}
	const fallbackEl =
		document.activeElement instanceof HTMLElement
			? document.activeElement.closest("button,[role='tab'],[role='radio']")
			: null;
	const rect = fallbackEl?.getBoundingClientRect();
	const resolvedOrigin =
		origin ??
		(rect
			? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
			: null);
	if (resolvedOrigin) {
		document.documentElement.style.setProperty(
			"--rs-theme-x",
			`${resolvedOrigin.x}px`,
		);
		document.documentElement.style.setProperty(
			"--rs-theme-y",
			`${resolvedOrigin.y}px`,
		);
	}
	const token = ++activeThemeTransitionToken;
	document.documentElement.dataset.themeTransitioning = "true";
	const vt = doc.startViewTransition(applyTheme);
	const clearFlag = () => {
		if (activeThemeTransitionToken === token) {
			delete document.documentElement.dataset.themeTransitioning;
		}
	};
	if (vt && typeof vt.finished?.finally === "function") {
		vt.finished.finally(clearFlag);
	} else {
		window.setTimeout(clearFlag, RS_DURATION_MS.theme + 120);
	}
}
