"use client";

import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

export interface RailChildItem {
	id: string;
	label: string;
	icon?: React.ReactNode;
	activeIcon?: React.ReactNode;
	href?: string;
}

export interface RailItem {
	id: string;
	label: string;
	icon: React.ReactNode;
	activeIcon?: React.ReactNode;
	href?: string;
	children?: readonly RailChildItem[];
}

export interface RailProps {
	logo: React.ReactNode;
	items: readonly RailItem[];
	bottomItem?: RailItem;
	activeId: string;
	onSelect: (id: string) => void;
	ariaLabel?: string;
	className?: string;
}

/**
 * EISD-exact floating glass navigation Rail (104px, radius 28px) with:
 * - Logo pinned at top, category navigation vertically centered, settings pinned at bottom
 * - One red active background that slides (spring bounce) between items and the settings button; no glass lens here
 * - Sibling-mounted frosted glass flyout (`rs-glass-flyout`, outside `<aside>` backdrop root)
 *   so `backdrop-filter: blur(...)` genuinely blurs page elements behind the submenu
 */
const BOTTOM_KEY = "__rail-bottom__";

const useIsomorphicLayoutEffect =
	typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export function Rail({
	logo,
	items,
	bottomItem,
	activeId,
	onSelect,
	ariaLabel = "Navigasi utama",
	className,
}: RailProps) {
	const [flyoutId, setFlyoutId] = React.useState<string | null>(null);
	const [flyoutTop, setFlyoutTop] = React.useState<number>(180);
	const asideRef = React.useRef<HTMLElement>(null);
	const flyoutRef = React.useRef<HTMLElement>(null);
	const buttonRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

	const flyoutItem = items.find((item) => item.id === flyoutId);

	const activePathOnly = activeId.split("?")[0] ?? activeId;
	const resolvedActiveRailId = React.useMemo(() => {
		const exact = items.find(
			(item) =>
				item.id === activeId ||
				item.id === activePathOnly ||
				Boolean(
					item.children?.some(
						(child) =>
							child.id === activeId ||
							(child.id.split("?")[0] === activePathOnly &&
								!child.id.includes("?")),
					),
				),
		);
		if (exact) return exact.id;
		const prefix = items.find(
			(item) =>
				activePathOnly.startsWith(`${item.id}/`) ||
				Boolean(
					item.children?.some((child) => {
						const base = child.id.split("?")[0] ?? child.id;
						return base !== "/" && activePathOnly.startsWith(`${base}/`);
					}),
				),
		);
		return prefix?.id ?? "";
	}, [activeId, activePathOnly, items]);

	// Latar aktif langsung meluncur ke item yang diketuk (optimistis), lalu
	// disetel ulang begitu rute benar-benar berganti.
	// Tombol bawah (Pengaturan) ikut dilalui latar yang sama.
	const isBottomActive = Boolean(
		bottomItem && bottomItem.id === activePathOnly,
	);
	const currentKey = isBottomActive ? BOTTOM_KEY : resolvedActiveRailId;
	const [pendingId, setPendingId] = React.useState<string | null>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: reset saat rute berganti.
	React.useEffect(() => {
		setPendingId(null);
	}, [currentKey]);
	const shownKey = pendingId ?? currentKey;
	const shownRailId = shownKey === BOTTOM_KEY ? "" : shownKey;
	const isBottomShown = shownKey === BOTTOM_KEY;
	const go = (key: string | null, href: string) => {
		setFlyoutId(null);
		if (key && key !== currentKey) setPendingId(key);
		onSelect(href);
	};

	// Satu latar merah untuk seluruh rail: diukur relatif ke <aside> agar bisa
	// meluncur antarmenu maupun ke tombol Pengaturan di bawah.
	const bottomRef = React.useRef<HTMLButtonElement>(null);
	const [indicatorRect, setIndicatorRect] = React.useState<{
		x: number;
		y: number;
		w: number;
		h: number;
	} | null>(null);
	useIsomorphicLayoutEffect(() => {
		const aside = asideRef.current;
		if (!aside) return;
		const update = () => {
			const el = isBottomShown
				? bottomRef.current
				: shownRailId
					? buttonRefs.current[shownRailId]
					: null;
			if (!el) return;
			const a = aside.getBoundingClientRect();
			const r = el.getBoundingClientRect();
			if (r.width === 0) return;
			setIndicatorRect({
				x: r.left - a.left - aside.clientLeft,
				y: r.top - a.top - aside.clientTop,
				w: r.width,
				h: r.height,
			});
		};
		update();
		const observer =
			typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
		observer?.observe(aside);
		window.addEventListener("resize", update);
		return () => {
			observer?.disconnect();
			window.removeEventListener("resize", update);
		};
	}, [isBottomShown, shownRailId]);

	const openFlyoutFor = React.useCallback(
		(id: string) => {
			const targetItem = items.find((item) => item.id === id);
			const btn = buttonRefs.current[id];
			if (btn && typeof window !== "undefined") {
				const rect = btn.getBoundingClientRect();
				const childCount = targetItem?.children?.length ?? 3;
				const estimatedHeight = 56 + childCount * 54;
				const maxTop = Math.max(16, window.innerHeight - estimatedHeight - 20);
				setFlyoutTop(Math.max(16, Math.min(maxTop, rect.top - 10)));
			}
			setFlyoutId(id);
		},
		[items],
	);

	React.useEffect(() => {
		if (!flyoutId) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				setFlyoutId(null);
			}
		};
		const onPointerDown = (event: PointerEvent) => {
			const target = event.target as Node;
			if (
				!asideRef.current?.contains(target) &&
				!flyoutRef.current?.contains(target)
			) {
				setFlyoutId(null);
			}
		};
		const onResize = () => setFlyoutId(null);
		document.addEventListener("keydown", onKeyDown);
		document.addEventListener("pointerdown", onPointerDown);
		window.addEventListener("resize", onResize);
		return () => {
			document.removeEventListener("keydown", onKeyDown);
			document.removeEventListener("pointerdown", onPointerDown);
			window.removeEventListener("resize", onResize);
		};
	}, [flyoutId]);

	return (
		<>
			<aside
				ref={asideRef}
				aria-label={ariaLabel}
				className={cn(
					"rs-glass fixed top-4 bottom-4 left-4 z-40 flex w-[var(--rs-rail-w)] flex-col items-center justify-between overflow-visible rounded-rs-2xl px-2 py-4",
					className,
				)}
			>
				{indicatorRect && (
					<span
						aria-hidden="true"
						data-testid="rail-active-indicator"
						style={{
							transform: `translate(${indicatorRect.x}px, ${indicatorRect.y}px)`,
							width: `${indicatorRect.w}px`,
							height: `${indicatorRect.h}px`,
							opacity: shownKey ? 1 : 0,
						}}
						className="rs-nav-indicator pointer-events-none absolute top-0 left-0 z-0 rounded-rs-xl bg-[var(--rs-rail-active-bg)] shadow-[var(--rs-shadow-nav-pill)]"
					/>
				)}

				{/* Top logo */}
				<div className="flex w-full shrink-0 items-center justify-center">
					{logo}
				</div>

				{/* Vertically centered category navigation (EISD exact) */}
				<nav
					aria-label={ariaLabel}
					className="my-auto flex w-full items-center py-4"
				>
					<div className="relative flex w-full flex-col gap-2">
						{items.map((item) => {
							const hasChildren = Boolean(
								item.children && item.children.length > 0,
							);
							const isRealActive = item.id === resolvedActiveRailId;
							const isShown = item.id === shownRailId;
							const isFlyoutOpen = flyoutId === item.id;

							return (
								<div key={item.id} className="relative">
									<button
										ref={(el) => {
											buttonRefs.current[item.id] = el;
										}}
										type="button"
										aria-current={isRealActive ? "page" : undefined}
										aria-haspopup={hasChildren ? "menu" : undefined}
										aria-expanded={hasChildren ? isFlyoutOpen : undefined}
										onClick={() => {
											if (hasChildren) {
												if (flyoutId === item.id) {
													setFlyoutId(null);
												} else {
													openFlyoutFor(item.id);
												}
											} else {
												go(item.id, item.href ?? item.id);
											}
										}}
										className={cn(
											"relative z-10 flex min-h-15 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-rs-xl px-1.5 py-2 text-center transition-[background-color,color,box-shadow,transform] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-out)]",
											"active:scale-[0.96]",
											isShown
												? "text-[var(--rs-rail-active-fg)]"
												: isFlyoutOpen
													? "bg-[var(--rs-surface)] text-[var(--rs-ink)] shadow-[var(--rs-shadow-nav-pill)]"
													: "text-[var(--rs-ink-muted)] hover:bg-[var(--rs-surface)]/80 hover:text-[var(--rs-ink)]",
										)}
									>
										<span className="inline-flex flex-col items-center gap-1">
											<span aria-hidden="true">
												{isShown && item.activeIcon
													? item.activeIcon
													: item.icon}
											</span>
											<span className="rs-text-nav">{item.label}</span>
										</span>
									</button>
								</div>
							);
						})}
					</div>
				</nav>

				{/* Bottom settings/account icon button */}
				{bottomItem && (
					<button
						ref={bottomRef}
						type="button"
						aria-label={bottomItem.label}
						title={bottomItem.label}
						aria-current={bottomItem.id === activePathOnly ? "page" : undefined}
						onClick={() => go(BOTTOM_KEY, bottomItem.id)}
						className={cn(
							"relative z-10 flex size-13 shrink-0 cursor-pointer items-center justify-center rounded-rs-xl transition-[background-color,color,transform] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-out)] active:scale-[0.95]",
							isBottomShown
								? "text-[var(--rs-rail-active-fg)]"
								: "text-[var(--rs-ink-muted)] hover:bg-[var(--rs-surface)]/80 hover:text-[var(--rs-ink)]",
						)}
					>
						<span aria-hidden="true">
							{isBottomShown && bottomItem.activeIcon
								? bottomItem.activeIcon
								: bottomItem.icon}
						</span>
					</button>
				)}
			</aside>

			{/* Sibling-mounted EISD frosted glass flyout so backdrop-filter genuinely blurs the page behind it */}
			{flyoutItem?.children && (
				<nav
					ref={flyoutRef}
					data-testid="rail-flyout-menu"
					aria-label={`Submenu ${flyoutItem.label}`}
					style={{
						top: `${flyoutTop}px`,
						left: "calc(var(--rs-rail-w) + 28px)",
					}}
					className="rs-glass-flyout rs-flyout-enter fixed z-50 w-66 rounded-rs-2xl p-3"
				>
					<p className="rs-text-eyebrow px-2.5 pt-1 pb-2 text-[var(--rs-ink-muted)]">
						{flyoutItem.label}
					</p>
					<div
						role="menu"
						aria-label={flyoutItem.label}
						className="flex flex-col gap-1"
					>
						{flyoutItem.children.map((child) => {
							const isChildActive =
								child.id === activeId ||
								(!child.id.includes("?") && child.id === activePathOnly);
							return (
								<button
									key={child.id}
									type="button"
									role="menuitem"
									aria-current={isChildActive ? "page" : undefined}
									onClick={() => go(flyoutItem.id, child.href ?? child.id)}
									className={cn(
										"rs-text-menu flex min-h-12.5 w-full cursor-pointer items-center gap-3 rounded-rs-lg px-2 py-1.5 text-left",
										"transition-[background-color,transform] duration-[var(--rs-dur-press)] active:scale-[0.98]",
										isChildActive
											? "rs-text-menu-current bg-[var(--rs-surface)]/85 text-[var(--rs-brand-ink)] shadow-[var(--rs-shadow-nav-pill)]"
											: "text-[var(--rs-ink)] hover:bg-[var(--rs-surface)]/75",
									)}
								>
									{child.icon && (
										<span
											className={cn(
												"inline-flex size-9 shrink-0 items-center justify-center rounded-rs-md",
												isChildActive
													? "bg-[var(--rs-rail-active-bg)] text-[var(--rs-rail-active-fg)]"
													: "bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]",
											)}
											aria-hidden="true"
										>
											{isChildActive && child.activeIcon
												? child.activeIcon
												: child.icon}
										</span>
									)}
									<span className="truncate">{child.label}</span>
								</button>
							);
						})}
					</div>
				</nav>
			)}
		</>
	);
}
