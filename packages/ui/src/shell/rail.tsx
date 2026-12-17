"use client";

import { CaretRight } from "@phosphor-icons/react";
import { useLiquidGlassDrag } from "@resora/ui/lib/use-liquid-glass";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

export interface RailChildItem {
	id: string;
	label: string;
	icon?: React.ReactNode;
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
	expanded?: boolean;
	ariaLabel?: string;
	className?: string;
}

/**
 * EISD-exact floating glass navigation Rail (104px, radius 28px) with:
 * - Logo pinned at top, category navigation vertically centered, settings pinned at bottom
 * - Vertical WebGL2 refractive Liquid-Glass lens on hold/drag across rail categories
 * - Sibling-mounted frosted glass flyout (`rs-glass-flyout`, outside `<aside>` backdrop root)
 *   so `backdrop-filter: blur(...)` genuinely blurs page elements behind the submenu
 */
export function Rail({
	logo,
	items,
	bottomItem,
	activeId,
	onSelect,
	expanded = false,
	ariaLabel = "Navigasi utama",
	className,
}: RailProps) {
	const [flyoutId, setFlyoutId] = React.useState<string | null>(null);
	const [flyoutTop, setFlyoutTop] = React.useState<number>(180);
	const asideRef = React.useRef<HTMLElement>(null);
	const flyoutRef = React.useRef<HTMLElement>(null);
	const buttonRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

	const flyoutItem = items.find((item) => item.id === flyoutId);

	const itemIds = React.useMemo(() => items.map((item) => item.id), [items]);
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

	const {
		trackRef,
		setItemRef,
		isLensActive,
		displayedId,
		suppressClickRef,
		lensCanvas,
		trackHandlers,
	} = useLiquidGlassDrag({
		ids: itemIds,
		activeId: resolvedActiveRailId || itemIds[0] || "",
		axis: "y",
		trackPadding: 0,
		onSelect: (id) => {
			setFlyoutId(null);
			const picked = items.find((item) => item.id === id);
			const targetHref = picked?.href ?? picked?.children?.[0]?.id ?? id;
			onSelect(targetHref);
		},
	});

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
					"rs-glass fixed top-4 bottom-4 left-4 z-40 flex flex-col items-center justify-between overflow-visible rounded-rs-2xl py-4",
					expanded
						? "w-[var(--rs-sidebar-w)] items-stretch px-3"
						: "w-[var(--rs-rail-w)] px-2",
					className,
				)}
			>
				{/* Top logo */}
				<div
					className={cn(
						"flex w-full shrink-0 items-center",
						expanded ? "gap-3 px-2" : "justify-center",
					)}
				>
					{logo}
				</div>

				{/* Vertically centered category navigation (EISD exact) */}
				<nav
					aria-label={ariaLabel}
					className="my-auto flex w-full items-center py-4"
				>
					<div
						ref={trackRef}
						data-glass-dragging={isLensActive ? "true" : "false"}
						{...trackHandlers}
						className="relative flex w-full touch-none select-none flex-col gap-2 overflow-visible"
					>
						{items.map((item) => {
							const hasChildren = Boolean(
								item.children && item.children.length > 0,
							);
							const isRealActive = item.id === resolvedActiveRailId;
							const isActive = isLensActive
								? item.id === displayedId
								: isRealActive;
							const isFlyoutOpen = flyoutId === item.id;

							return (
								<div key={item.id} className="relative">
									<button
										ref={(el) => {
											buttonRefs.current[item.id] = el;
											setItemRef(item.id)(el);
										}}
										type="button"
										aria-current={isRealActive ? "page" : undefined}
										aria-haspopup={hasChildren ? "menu" : undefined}
										aria-expanded={hasChildren ? isFlyoutOpen : undefined}
										onClick={() => {
											if (suppressClickRef.current) return;
											if (hasChildren) {
												if (flyoutId === item.id) {
													setFlyoutId(null);
												} else {
													openFlyoutFor(item.id);
												}
											} else {
												setFlyoutId(null);
												onSelect(item.href ?? item.id);
											}
										}}
										className={cn(
											"relative z-10 flex w-full cursor-pointer items-center rounded-rs-xl transition-[background-color,color,box-shadow,transform] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-out)]",
											!isLensActive && "active:scale-[0.96]",
											expanded
												? "min-h-11 justify-between gap-2.5 px-3 py-2 text-left"
												: "min-h-15 flex-col justify-center gap-1 px-1.5 py-2 text-center",
											isRealActive && !isLensActive
												? "bg-[var(--rs-rail-active-bg)] text-[var(--rs-rail-active-fg)] shadow-[var(--rs-shadow-nav-pill)]"
												: isFlyoutOpen && !isLensActive
													? "bg-[var(--rs-surface)] text-[var(--rs-ink)] shadow-[var(--rs-shadow-nav-pill)]"
													: isActive
														? "text-[var(--rs-ink)]"
														: "text-[var(--rs-ink-muted)] hover:bg-[var(--rs-surface)]/80 hover:text-[var(--rs-ink)]",
										)}
									>
										<span
											className={cn(
												"inline-flex items-center",
												expanded ? "gap-2.5" : "flex-col gap-1",
											)}
										>
											<span aria-hidden="true">
												{isActive && item.activeIcon
													? item.activeIcon
													: item.icon}
											</span>
											<span
												className={
													expanded
														? "rs-text-subhead"
														: "rs-text-caption font-semibold"
												}
											>
												{item.label}
											</span>
										</span>
										{expanded && hasChildren && (
											<CaretRight
												size={14}
												weight="bold"
												aria-hidden="true"
											/>
										)}
									</button>
								</div>
							);
						})}
						{lensCanvas}
					</div>
				</nav>

				{/* Bottom settings/account icon button */}
				{bottomItem && (
					<button
						type="button"
						aria-label={bottomItem.label}
						title={bottomItem.label}
						aria-current={bottomItem.id === activePathOnly ? "page" : undefined}
						onClick={() => {
							setFlyoutId(null);
							onSelect(bottomItem.id);
						}}
						className={cn(
							"flex shrink-0 cursor-pointer items-center transition-[background-color,color,transform] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-out)] active:scale-[0.95]",
							expanded
								? "min-h-11 w-full gap-2.5 rounded-rs-xl px-3 py-2 text-left"
								: "size-13 items-center justify-center rounded-rs-xl",
							bottomItem.id === activePathOnly
								? "bg-[var(--rs-rail-active-bg)] text-[var(--rs-rail-active-fg)] shadow-[var(--rs-shadow-nav-pill)]"
								: "text-[var(--rs-ink-muted)] hover:bg-[var(--rs-surface)]/80 hover:text-[var(--rs-ink)]",
						)}
					>
						<span aria-hidden="true">
							{bottomItem.id === activePathOnly && bottomItem.activeIcon
								? bottomItem.activeIcon
								: bottomItem.icon}
						</span>
						{expanded && (
							<span className="rs-text-subhead">{bottomItem.label}</span>
						)}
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
						left: expanded
							? "calc(var(--rs-sidebar-w) + 28px)"
							: "calc(var(--rs-rail-w) + 28px)",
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
									onClick={() => {
										setFlyoutId(null);
										onSelect(child.href ?? child.id);
									}}
									className={cn(
										"flex min-h-12.5 w-full cursor-pointer items-center gap-3 rounded-rs-lg px-2 py-1.5 text-left rs-text-callout font-bold",
										"transition-[background-color,transform] duration-[var(--rs-dur-press)] active:scale-[0.98]",
										isChildActive
											? "bg-[var(--rs-surface)]/85 text-[var(--rs-brand-ink)] shadow-[var(--rs-shadow-nav-pill)]"
											: "text-[var(--rs-ink)] hover:bg-[var(--rs-surface)]/75",
									)}
								>
									{child.icon && (
										<span
											className={cn(
												"inline-flex size-9 shrink-0 items-center justify-center rounded-rs-md",
												isChildActive
													? "bg-[var(--rs-brand)] text-[var(--rs-on-brand)]"
													: "bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]",
											)}
											aria-hidden="true"
										>
											{child.icon}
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
