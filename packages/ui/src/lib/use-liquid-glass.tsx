"use client";

import {
	captureHostBackdrop,
	getLiquidGlassEngine,
} from "@resora/ui/lib/liquid-glass-engine";
import { isLiteModeActive, prefersReducedMotion } from "@resora/ui/motion";
import * as React from "react";

export interface PillBounds {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface UseLiquidGlassOptions {
	ids: readonly string[];
	activeId: string;
	/**
	 * Item yang BENAR-BENAR sesuai rute (boleh ""). `activeId` bisa berupa
	 * cadangan (mis. item pertama) atau pilihan optimistis; lepas lensa di item
	 * yang sama dengan `activeId` tetap bernavigasi bila berbeda dari rute.
	 */
	currentId?: string;
	axis?: "x" | "y";
	onSelect: (id: string, origin?: { x: number; y: number }) => void;
	trackPadding?: number;
	/** Dipanggil dengan posisi lensa saat dilepas; lensa lalu langsung diturunkan. */
	onLepas?: (x: number) => void;
}

interface SpringScalar {
	x: number;
	v: number;
}

/** Di atas lama ketukan jari biasa (80–150 ms), supaya ketukan tidak ikut mengangkat lensa. */
const HOLD_DELAY_MS = 200;

/** Jari dan kursor selalu bergeser sedikit saat mengetuk. */
const DRAG_THRESHOLD_PX = 10;

const PAD_X = 28;

const PAD_Y = 28;

const MAX_SPRING_STEP = 1 / 240;

const useIsomorphicLayoutEffect =
	typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

function stepSpring(
	s: SpringScalar,
	target: number,
	omega: number,
	zeta: number,
	dt: number,
) {
	// Euler eksplisit meledak bila 2·ζ·ω·dt > 2 (frame lambat + pegas kaku): bagi
	// langkah jadi sub-langkah kecil supaya lensa tidak pernah terlempar.
	const steps = Math.max(1, Math.ceil(dt / MAX_SPRING_STEP));
	const h = dt / steps;
	for (let i = 0; i < steps; i++) {
		const a = -2 * zeta * omega * s.v - omega * omega * (s.x - target);
		s.v += a * h;
		s.x += s.v * h;
	}
}

/**
 * Shared EISD WebGL2 Liquid-Glass Optical Lens hook for ALL navigation & tab controls:
 * - Horizontal (`axis="x"`): BottomNav + every Segmented control across the app
 * - Vertical (`axis="y"`): Desktop Rail navigation
 *
 * Hold (>=200ms) or drag (>=10px) lifts a crystal-clear refractive droplet canvas
 * (z-30, padded 28px outside host so it bulges above/below the bar) that refracts,
 * magnifies, and chromatically disperses the live icons & text underneath it,
 * tracks finger/pointer with damped spring physics, and snaps to the nearest tab on release.
 */
export function useLiquidGlassDrag({
	ids,
	activeId,
	currentId,
	axis = "x",
	onSelect,
	trackPadding = 4,
	onLepas,
}: UseLiquidGlassOptions) {
	const trackRef = React.useRef<HTMLDivElement>(null);
	const canvasRef = React.useRef<HTMLCanvasElement>(null);
	const itemRefs = React.useRef<Record<string, HTMLElement | null>>({});
	const [pillBounds, setPillBounds] = React.useState<PillBounds | null>(null);
	const [isLensActive, setIsLensActive] = React.useState(false);
	// Lensa WebGL benar-benar sudah tergambar: sebelum itu pil biasa tetap terlihat.
	const [lensReady, setLensReady] = React.useState(false);
	const lensReadyRef = React.useRef(false);
	const markLensReady = React.useCallback((ready: boolean) => {
		if (lensReadyRef.current === ready) return;
		lensReadyRef.current = ready;
		setLensReady(ready);
	}, []);
	const [previewId, setPreviewId] = React.useState<string | null>(null);
	const [fallbackPos, setFallbackPos] = React.useState<PillBounds | null>(null);
	const suppressClickRef = React.useRef(false);
	const suppressTimerRef = React.useRef<number | undefined>(undefined);
	/** Naik tiap lensa diangkat atau dibatalkan; tangkapan layar yang telat diabaikan. */
	const liftTokenRef = React.useRef(0);
	const backdropCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
	const rafRef = React.useRef<number | null>(null);
	const lastFrameRef = React.useRef<number>(0);
	const springRef = React.useRef<{
		cx: SpringScalar;
		cy: SpringScalar;
		hw: SpringScalar;
		hh: SpringScalar;
		lift: SpringScalar;
		targetCx: number;
		targetCy: number;
		targetHw: number;
		targetHh: number;
		targetLift: number;
		dragging: boolean;
		active: boolean;
	}>({
		cx: { x: 0, v: 0 },
		cy: { x: 0, v: 0 },
		hw: { x: 32, v: 0 },
		hh: { x: 24, v: 0 },
		lift: { x: 0, v: 0 },
		targetCx: 0,
		targetCy: 0,
		targetHw: 32,
		targetHh: 24,
		targetLift: 0,
		dragging: false,
		active: false,
	});
	const dragMetaRef = React.useRef<{
		pointerId: number;
		startX: number;
		startY: number;
		lifted: boolean;
		timer: number | null;
	} | null>(null);
	const idsSignature = ids.join("|");
	const measureItemBounds = React.useCallback(
		(id: string): PillBounds | null => {
			const el = itemRefs.current[id];
			const track = trackRef.current;
			if (!el || !track) return null;
			// Ukuran tata letak, tanpa terpengaruh transform yang sedang berjalan.
			if (el.offsetParent === track)
				return {
					left: el.offsetLeft,
					top: el.offsetTop,
					width: el.offsetWidth,
					height: el.offsetHeight,
				};
			const elRect = el.getBoundingClientRect();
			const trackRect = track.getBoundingClientRect();
			return {
				left: elRect.left - trackRect.left,
				top: elRect.top - trackRect.top,
				width: elRect.width,
				height: elRect.height,
			};
		},
		[],
	);
	useIsomorphicLayoutEffect(() => {
		const update = () => {
			const b = measureItemBounds(activeId);
			if (!b) return;
			setPillBounds(b);
			// Pilihan berganti selagi lensa mendarat: belokkan, jangan mendarat di tab lama.
			const sp = springRef.current;
			if (!sp.active || sp.dragging) return;
			sp.targetCx = b.left + b.width / 2;
			sp.targetCy = b.top + b.height / 2;
			sp.targetHw = b.width / 2;
			sp.targetHh = b.height / 2;
		};
		update();
		const raf = window.requestAnimationFrame(update);
		let alive = true;
		document.fonts?.ready
			.then(() => {
				if (alive) update();
			})
			.catch(() => undefined);
		window.addEventListener("resize", update);
		// Badge, font, atau lebar kontainer berubah → ukur ulang pil.
		const observer =
			typeof ResizeObserver === "undefined"
				? null
				: new ResizeObserver(() => update());
		const track = trackRef.current;
		if (observer && track) {
			observer.observe(track);
			for (const el of Object.values(itemRefs.current)) {
				if (el) observer.observe(el);
			}
		}
		return () => {
			alive = false;
			window.cancelAnimationFrame(raf);
			window.removeEventListener("resize", update);
			observer?.disconnect();
		};
	}, [activeId, idsSignature, measureItemBounds]);
	const stopLoop = React.useCallback(() => {
		if (rafRef.current !== null) {
			window.cancelAnimationFrame(rafRef.current);
			rafRef.current = null;
		}
	}, []);
	React.useEffect(() => {
		return () => {
			stopLoop();
			if (dragMetaRef.current?.timer) {
				window.clearTimeout(dragMetaRef.current.timer);
			}
		};
	}, [stopLoop]);
	const findNearestId = React.useCallback(
		(localX: number, localY: number): string => {
			let bestId = activeId;
			let bestDist = Number.POSITIVE_INFINITY;
			for (const id of ids) {
				const el = itemRefs.current[id];
				if (!el || el.hasAttribute("disabled")) continue;
				const bounds = measureItemBounds(id);
				if (!bounds) continue;
				const cx = bounds.left + bounds.width / 2;
				const cy = bounds.top + bounds.height / 2;
				const dx = localX - cx;
				const dy = localY - cy;
				const dist =
					axis === "x"
						? Math.abs(dx) + Math.abs(dy) * 0.25
						: Math.abs(dy) + Math.abs(dx) * 0.25;
				if (dist < bestDist) {
					bestDist = dist;
					bestId = id;
				}
			}
			return bestId;
		},
		[activeId, axis, ids, measureItemBounds],
	);
	/** Turunkan lensa seketika; pil biasa melanjutkan geraknya sendiri. */
	const dropLens = React.useCallback(() => {
		stopLoop();
		liftTokenRef.current++;
		const sp = springRef.current;
		sp.active = false;
		sp.dragging = false;
		sp.targetLift = 0;
		markLensReady(false);
		setIsLensActive(false);
		setPreviewId(null);
		setFallbackPos(null);
	}, [markLensReady, stopLoop]);
	const runAnimationLoop = React.useCallback(() => {
		stopLoop();
		lastFrameRef.current = performance.now();
		// Ukuran track & tema tidak berubah selama satu sesi geser: baca sekali.
		const frame = { w: -1, h: -1, dark: false };
		const tick = (now: number) => {
			const dt = Math.min(
				0.032,
				Math.max(0.004, (now - lastFrameRef.current) / 1000),
			);
			lastFrameRef.current = now;
			const sp = springRef.current;
			const posOmega = sp.dragging ? 40 : 16;
			const posZeta = sp.dragging ? 0.99 : 0.78;
			const liftOmega = sp.targetLift > 0.5 ? 18 : 22;
			const liftZeta = sp.targetLift > 0.5 ? 0.65 : 0.9;
			stepSpring(sp.cx, sp.targetCx, posOmega, posZeta, dt);
			stepSpring(sp.cy, sp.targetCy, posOmega, posZeta, dt);
			stepSpring(sp.hw, sp.targetHw, 18, 0.75, dt);
			stepSpring(sp.hh, sp.targetHh, 18, 0.75, dt);
			stepSpring(sp.lift, sp.targetLift, liftOmega, liftZeta, dt);
			const lift = Math.max(0, Math.min(1.15, sp.lift.x));
			const host = trackRef.current;
			const canvas = canvasRef.current;
			const engine = getLiquidGlassEngine();
			const backdrop = backdropCanvasRef.current;
			if (host && canvas && engine && backdrop) {
				const dpr = Math.min(2, window.devicePixelRatio || 1);
				if (frame.w < 0) {
					const hostRect = host.getBoundingClientRect();
					frame.w = hostRect.width + PAD_X * 2;
					frame.h = hostRect.height + PAD_Y * 2;
					frame.dark =
						document.documentElement.classList.contains("dark") ||
						document.documentElement.dataset.theme === "dark";
				}
				const { w, h, dark: isDark } = frame;
				// Bulge +12% width and +36% height on horizontal bars (EISD exact)
				const scaleW = axis === "x" ? 1 + 0.12 * lift : 1 + 0.14 * lift;
				const scaleH = axis === "x" ? 1 + 0.36 * lift : 1 + 0.18 * lift;
				const halfW = sp.hw.x * scaleW;
				const halfH = sp.hh.x * scaleH;
				engine.uploadBackdrop(backdrop);
				engine.renderTo(canvas, {
					width: w,
					height: h,
					dpr,
					centerX: sp.cx.x + PAD_X,
					centerY: sp.cy.x + PAD_Y,
					halfW,
					halfH,
					radius:
						axis === "y" ? Math.min(24, halfW, halfH) : Math.min(halfW, halfH),
					lift: Math.min(1, lift),
					isDark,
				});
				markLensReady(true);
			}
			const settled =
				!sp.dragging &&
				sp.targetLift === 0 &&
				Math.abs(sp.lift.x) < 0.015 &&
				Math.abs(sp.cx.x - sp.targetCx) < 0.5 &&
				Math.abs(sp.cy.x - sp.targetCy) < 0.5;
			if (settled) {
				sp.active = false;
				markLensReady(false);
				setIsLensActive(false);
				setPreviewId(null);
				setFallbackPos(null);
				if (canvas) {
					const ctx = canvas.getContext("2d");
					ctx?.clearRect(0, 0, canvas.width, canvas.height);
				}
				rafRef.current = null;
				return;
			}
			rafRef.current = window.requestAnimationFrame(tick);
		};
		rafRef.current = window.requestAnimationFrame(tick);
	}, [axis, markLensReady, stopLoop]);
	const updateTargetFromPointer = React.useCallback(
		(clientX: number, clientY: number) => {
			const host = trackRef.current;
			if (!host) return null;
			const hostRect = host.getBoundingClientRect();
			const localX = clientX - hostRect.left;
			const localY = clientY - hostRect.top;
			const nearestId = findNearestId(localX, localY);
			const nearestBounds = measureItemBounds(nearestId) ?? pillBounds;
			if (!nearestBounds) return null;
			const hw = nearestBounds.width / 2;
			const hh = nearestBounds.height / 2;
			const sp = springRef.current;
			if (axis === "x") {
				const minCx = trackPadding + hw;
				const maxCx = Math.max(minCx, hostRect.width - trackPadding - hw);
				sp.targetCx = Math.max(minCx, Math.min(maxCx, localX));
				sp.targetCy = nearestBounds.top + hh;
			} else {
				const minCy = trackPadding + hh;
				const maxCy = Math.max(minCy, hostRect.height - trackPadding - hh);
				sp.targetCx = nearestBounds.left + hw;
				sp.targetCy = Math.max(minCy, Math.min(maxCy, localY));
			}
			sp.targetHw = hw;
			sp.targetHh = hh;
			setPreviewId(nearestId);
			if (!getLiquidGlassEngine()) {
				setFallbackPos({
					left: sp.targetCx - hw,
					top: sp.targetCy - hh,
					width: nearestBounds.width,
					height: nearestBounds.height,
				});
			}
			return nearestId;
		},
		[axis, findNearestId, measureItemBounds, pillBounds, trackPadding],
	);
	const liftLens = React.useCallback(
		(clientX: number, clientY: number) => {
			const host = trackRef.current;
			if (!host) return;
			const startBounds = measureItemBounds(activeId) ?? pillBounds;
			if (!startBounds) return;
			const sp = springRef.current;
			const hw = startBounds.width / 2;
			const hh = startBounds.height / 2;
			// Lensa yang masih mendarat diangkat lagi dari tempatnya sekarang.
			if (!lensReadyRef.current) {
				sp.cx = { x: startBounds.left + hw, v: 0 };
				sp.cy = { x: startBounds.top + hh, v: 0 };
				sp.hw = { x: hw, v: 0 };
				sp.hh = { x: hh, v: 0 };
				sp.lift = { x: 0.05, v: 2.5 };
			}
			sp.targetLift = 1;
			sp.dragging = true;
			sp.active = true;
			setIsLensActive(true);
			updateTargetFromPointer(clientX, clientY);
			const engine = getLiquidGlassEngine();
			if (engine) {
				const dpr = Math.min(2, window.devicePixelRatio || 1);
				const token = ++liftTokenRef.current;
				// Capture after React commits lens-active state so active rail/tab colors normalize
				window.requestAnimationFrame(() => {
					if (token !== liftTokenRef.current) return;
					captureHostBackdrop(host, PAD_X, PAD_Y, dpr)
						.then((captured) => {
							if (token !== liftTokenRef.current) return;
							backdropCanvasRef.current = captured;
							runAnimationLoop();
						})
						.catch(() => {
							// Tangkapan gagal: jangan biarkan lensa menggantung tak terlihat.
							if (token === liftTokenRef.current) dropLens();
						});
				});
			}
		},
		[
			activeId,
			measureItemBounds,
			pillBounds,
			dropLens,
			runAnimationLoop,
			updateTargetFromPointer,
		],
	);
	const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 && event.pointerType === "mouse") return;
		// Sentuhan baru selalu sah, walau lensa sebelumnya baru saja dilepas.
		suppressClickRef.current = false;
		if (isLiteModeActive() || prefersReducedMotion()) return;
		const host = trackRef.current;
		if (!host) return;
		const pointerId = event.pointerId;
		const startX = event.clientX;
		const startY = event.clientY;
		const timer = window.setTimeout(() => {
			const meta = dragMetaRef.current;
			if (!meta || meta.pointerId !== pointerId || meta.lifted) return;
			meta.lifted = true;
			liftLens(startX, startY);
			try {
				host.setPointerCapture(pointerId);
			} catch {
				// ignore
			}
		}, HOLD_DELAY_MS);
		dragMetaRef.current = {
			pointerId,
			startX,
			startY,
			lifted: false,
			timer,
		};
	};
	const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
		const meta = dragMetaRef.current;
		if (!meta || meta.pointerId !== event.pointerId) return;
		const delta =
			axis === "x"
				? Math.abs(event.clientX - meta.startX)
				: Math.abs(event.clientY - meta.startY);
		if (!meta.lifted && delta >= DRAG_THRESHOLD_PX) {
			if (meta.timer) {
				window.clearTimeout(meta.timer);
				meta.timer = null;
			}
			meta.lifted = true;
			liftLens(event.clientX, event.clientY);
			try {
				trackRef.current?.setPointerCapture(event.pointerId);
			} catch {
				// ignore
			}
		}
		if (meta.lifted) {
			updateTargetFromPointer(event.clientX, event.clientY);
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
		const targetId =
			updateTargetFromPointer(event.clientX, event.clientY) ??
			previewId ??
			activeId;
		const sp = springRef.current;
		sp.dragging = false;
		if (!cancelled && targetId) {
			const snapped = measureItemBounds(targetId);
			if (snapped) {
				sp.targetCx = snapped.left + snapped.width / 2;
				sp.targetCy = snapped.top + snapped.height / 2;
				sp.targetHw = snapped.width / 2;
				sp.targetHh = snapped.height / 2;
				setPillBounds(snapped);
			}
			sp.targetLift = 0;
			suppressClickRef.current = true;
			window.clearTimeout(suppressTimerRef.current);
			suppressTimerRef.current = window.setTimeout(() => {
				suppressClickRef.current = false;
			}, 160);
			const targetEl = itemRefs.current[targetId];
			const rect = targetEl?.getBoundingClientRect();
			const origin = rect
				? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
				: undefined;
			if (targetId !== (currentId ?? activeId)) {
				onSelect(targetId, origin);
			}
		} else {
			sp.targetLift = 0;
		}
		// onLepas: pemanggil melanjutkan geraknya sendiri dari titik lensa dilepas.
		onLepas?.(sp.cx.x);
		// Dilepas sebelum lensa sempat tergambar: pil biasa saja yang meluncur.
		if (onLepas || !getLiquidGlassEngine() || !lensReadyRef.current) dropLens();
	};
	const setItemRef = (id: string) => (el: HTMLElement | null) => {
		itemRefs.current[id] = el;
	};
	const lensCanvas = (
		<canvas
			ref={canvasRef}
			data-glass-skip=""
			data-testid="liquid-glass-canvas"
			style={{
				position: "absolute",
				left: -PAD_X,
				top: -PAD_Y,
				width: `calc(100% + ${PAD_X * 2}px)`,
				height: `calc(100% + ${PAD_Y * 2}px)`,
				pointerEvents: "none",
				zIndex: 30,
				opacity: isLensActive ? 1 : 0,
			}}
		/>
	);
	return {
		trackRef,
		setItemRef,
		pillBounds,
		isLensActive,
		lensReady,
		fallbackPos,
		displayedId: isLensActive && previewId ? previewId : activeId,
		suppressClickRef,
		lensCanvas,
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
