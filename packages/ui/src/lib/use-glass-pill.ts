"use client";

import { isLiteModeActive, prefersReducedMotion } from "@resora/ui/motion";
import * as React from "react";

const HOLD_DELAY_MS = 100;
const DRAG_THRESHOLD_PX = 4;

export interface PillRect {
	left: number;
	width: number;
}

export interface GlassLensState extends PillRect {
	active: boolean;
	previewId: string;
}

export interface UseGlassPillOptions {
	ids: readonly string[];
	activeId: string;
	onSelect: (id: string, origin?: { x: number; y: number }) => void;
	trackPadding?: number;
}

/**
 * Shared EISD hold-and-drag liquid-glass pill interaction for BOTH BottomNav and
 * every Segmented / tab control across the app.
 * - Tap (<100ms, <4px): immediate normal tab selection + smooth sliding pill
 * - Hold (>=100ms) or drag (>=4px): lifts liquid-glass pill behind buttons (z-0 so
 *   icons & labels remain 100% crisp and visible), tracks finger/cursor smoothly,
 *   highlights the nearest tab, and snaps + activates it on release.
 */
export function useGlassPillDrag({
	ids,
	activeId,
	onSelect,
	trackPadding = 4,
}: UseGlassPillOptions) {
	const trackRef = React.useRef<HTMLDivElement>(null);
	const itemRefs = React.useRef<Record<string, HTMLElement | null>>({});
	const [pillRect, setPillRect] = React.useState<PillRect | null>(null);
	const [lensState, setLensState] = React.useState<GlassLensState | null>(null);

	const dragMetaRef = React.useRef<{
		pointerId: number;
		startX: number;
		pillWidth: number;
		lifted: boolean;
		timer: number | null;
	} | null>(null);
	const suppressClickRef = React.useRef(false);

	const idsSignature = ids.join("|");

	const measureItemRect = React.useCallback((id: string): PillRect | null => {
		const el = itemRefs.current[id];
		if (!el) return null;
		return { left: el.offsetLeft, width: el.offsetWidth };
	}, []);

	React.useEffect(() => {
		const update = () => {
			const rect = measureItemRect(activeId);
			if (rect) setPillRect(rect);
		};
		update();
		const raf = window.requestAnimationFrame(update);
		window.addEventListener("resize", update);
		return () => {
			window.cancelAnimationFrame(raf);
			window.removeEventListener("resize", update);
		};
	}, [activeId, idsSignature, measureItemRect]);

	React.useEffect(() => {
		return () => {
			if (dragMetaRef.current?.timer) {
				window.clearTimeout(dragMetaRef.current.timer);
			}
		};
	}, []);

	const findNearestId = React.useCallback(
		(centerX: number): string => {
			let bestId = activeId;
			let bestDist = Number.POSITIVE_INFINITY;
			for (const id of ids) {
				const el = itemRefs.current[id];
				if (!el || el.hasAttribute("disabled")) continue;
				const itemCenter = el.offsetLeft + el.offsetWidth / 2;
				const dist = Math.abs(centerX - itemCenter);
				if (dist < bestDist) {
					bestDist = dist;
					bestId = id;
				}
			}
			return bestId;
		},
		[activeId, ids],
	);

	const computeLensPosition = React.useCallback(
		(clientX: number, fallbackWidth: number) => {
			const track = trackRef.current;
			if (!track) return null;
			const trackRect = track.getBoundingClientRect();
			const rawCenter = clientX - trackRect.left;
			const nearestId = findNearestId(rawCenter);
			const nearestEl = itemRefs.current[nearestId];
			const width = nearestEl ? nearestEl.offsetWidth : fallbackWidth;
			const maxLeft = Math.max(
				trackPadding,
				trackRect.width - width - trackPadding,
			);
			const left = Math.max(
				trackPadding,
				Math.min(maxLeft, rawCenter - width / 2),
			);
			return { left, width, previewId: nearestId };
		},
		[findNearestId, trackPadding],
	);

	const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 && event.pointerType === "mouse") return;
		if (isLiteModeActive() || prefersReducedMotion()) return;
		const track = trackRef.current;
		if (!track) return;

		const currentRect = measureItemRect(activeId) ??
			pillRect ?? { left: trackPadding, width: 72 };
		const pointerId = event.pointerId;
		const startX = event.clientX;

		const timer = window.setTimeout(() => {
			const meta = dragMetaRef.current;
			if (!meta || meta.pointerId !== pointerId || meta.lifted) return;
			meta.lifted = true;
			const pos = computeLensPosition(startX, meta.pillWidth);
			if (pos) {
				setLensState({ active: true, ...pos });
			}
			try {
				track.setPointerCapture(pointerId);
			} catch {
				// pointer already released
			}
		}, HOLD_DELAY_MS);

		dragMetaRef.current = {
			pointerId,
			startX,
			pillWidth: currentRect.width,
			lifted: false,
			timer,
		};
	};

	const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
		const meta = dragMetaRef.current;
		if (!meta || meta.pointerId !== event.pointerId) return;
		const dx = Math.abs(event.clientX - meta.startX);

		if (!meta.lifted && dx >= DRAG_THRESHOLD_PX) {
			if (meta.timer) {
				window.clearTimeout(meta.timer);
				meta.timer = null;
			}
			meta.lifted = true;
			try {
				trackRef.current?.setPointerCapture(event.pointerId);
			} catch {
				// ignore
			}
		}

		if (meta.lifted) {
			const pos = computeLensPosition(event.clientX, meta.pillWidth);
			if (pos) {
				setLensState({ active: true, ...pos });
			}
		}
	};

	const finishDrag = (
		event: React.PointerEvent<HTMLDivElement>,
		cancelled: boolean,
	) => {
		const meta = dragMetaRef.current;
		if (!meta || meta.pointerId !== event.pointerId) return;
		if (meta.timer) {
			window.clearTimeout(meta.timer);
			meta.timer = null;
		}
		dragMetaRef.current = null;
		try {
			if (trackRef.current?.hasPointerCapture(event.pointerId)) {
				trackRef.current.releasePointerCapture(event.pointerId);
			}
		} catch {
			// ignore
		}

		if (!meta.lifted) return;

		const finalPos = computeLensPosition(event.clientX, meta.pillWidth);
		const targetId = finalPos?.previewId ?? lensState?.previewId;
		setLensState(null);

		if (!cancelled && targetId) {
			const snapped = measureItemRect(targetId);
			if (snapped) setPillRect(snapped);
			suppressClickRef.current = true;
			window.setTimeout(() => {
				suppressClickRef.current = false;
			}, 140);
			const targetEl = itemRefs.current[targetId];
			const rect = targetEl?.getBoundingClientRect();
			const origin = rect
				? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
				: undefined;
			if (targetId !== activeId) {
				onSelect(targetId, origin);
			}
		}
	};

	const setItemRef = (id: string) => (el: HTMLElement | null) => {
		itemRefs.current[id] = el;
	};

	return {
		trackRef,
		setItemRef,
		pillRect,
		lensState,
		displayedId: lensState?.active ? lensState.previewId : activeId,
		suppressClickRef,
		trackHandlers: {
			onPointerDown,
			onPointerMove,
			onPointerUp: (e: React.PointerEvent<HTMLDivElement>) =>
				finishDrag(e, false),
			onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) =>
				finishDrag(e, true),
		},
	};
}
