/**
 * Single-source motion library for RESORA UI.
 * Values aligned 1:1 with live EISD Practicum CSS & 05-Visual-Design-Specification.md §9.
 */

export const RS_EASE = {
	out: "cubic-bezier(0.16, 1, 0.3, 1)",
	standard: "cubic-bezier(0.2, 0.8, 0.2, 1)",
	spring: "cubic-bezier(0.34, 1.32, 0.64, 1)",
	exit: "cubic-bezier(0.4, 0, 1, 1)",
	theme: "cubic-bezier(0.5, 0, 0.25, 1)",
} as const;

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

export const RS_STAGGER = {
	stepMs: 35,
	maxItems: 6,
} as const;

export const RS_MOTION_VARS = {
	easeOut: "var(--rs-ease-out)",
	easeStandard: "var(--rs-ease-standard)",
	easeSpring: "var(--rs-ease-spring)",
	easeExit: "var(--rs-ease-exit)",
	easeTheme: "var(--rs-ease-theme)",
	durPress: "var(--rs-dur-press)",
	durInstant: "var(--rs-dur-instant)",
	durFast: "var(--rs-dur-fast)",
	durFlyout: "var(--rs-dur-flyout)",
	durBase: "var(--rs-dur-base)",
	durScrim: "var(--rs-dur-scrim)",
	durExit: "var(--rs-dur-exit)",
	durSlow: "var(--rs-dur-slow)",
	durSettle: "var(--rs-dur-settle)",
	durPopup: "var(--rs-dur-popup)",
	durEnter: "var(--rs-dur-enter)",
	durTheme: "var(--rs-dur-theme)",
	staggerStep: "var(--rs-stagger-step)",
} as const;

export function getStaggerDelayMs(index: number): number {
	const clamped = Math.max(0, Math.min(index, RS_STAGGER.maxItems - 1));
	return clamped * RS_STAGGER.stepMs;
}

export function getStaggerStyle(index: number): { animationDelay: string } {
	const clamped = Math.max(0, Math.min(index, RS_STAGGER.maxItems - 1));
	return {
		animationDelay: `calc(var(--rs-stagger-step) * ${clamped})`,
	};
}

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
