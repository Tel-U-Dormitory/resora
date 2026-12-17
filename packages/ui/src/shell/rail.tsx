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
 * - Vertical WebGL2 refractive Liquid-Glass lens on hold/drag across rail items
 * - Smooth click-opened glass flyout (256px, radius 22px, 36px tinted icon boxes)
 * - Compact 52x52 icon-only bottom settings/account button when collapsed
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
	const asideRef = React.useRef<HTMLElement>(null);
	const flyoutItem = items.find((item) => item.id === flyoutId);

	const itemIds = React.useMemo(() => items.map((item) => item.id), [items]);
	const resolvedActiveRailId = React.useMemo(() => {
		const match = items.find(
			(item) =>
				item.id === activeId ||
				Boolean(item.children?.some((child) => child.id === activeId)),
		);
		return match?.id ?? "";
	}, [activeId, items]);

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
			onSelect(id);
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
			if (
				asideRef.current &&
				!asideRef.current.contains(event.target as Node)
			) {
				setFlyoutId(null);
			}
		};
		document.addEventListener("keydown", onKeyDown);
		document.addEventListener("pointerdown", onPointerDown);
		return () => {
			document.removeEventListener("keydown", onKeyDown);
			document.removeEventListener("pointerdown", onPointerDown);
		};
	}, [flyoutId]);

	return (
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
			<div className="flex w-full flex-col gap-5">
				<div
					className={cn(
						"flex items-center",
						expanded ? "gap-3 px-2" : "justify-center",
					)}
				>
					{logo}
				</div>

				<nav aria-label={ariaLabel} className="w-full">
					<div
						ref={trackRef}
						data-glass-dragging={isLensActive ? "true" : "false"}
						{...trackHandlers}
						className="relative flex w-full touch-none select-none flex-col gap-1.5 overflow-visible"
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
										ref={setItemRef(item.id)}
										type="button"
										aria-current={isRealActive ? "page" : undefined}
										aria-expanded={hasChildren ? isFlyoutOpen : undefined}
										onClick={() => {
											if (suppressClickRef.current) return;
											if (hasChildren) {
												setFlyoutId((prev) =>
													prev === item.id ? null : item.id,
												);
											} else {
												setFlyoutId(null);
												onSelect(item.id);
											}
										}}
										className={cn(
											"relative z-10 flex w-full cursor-pointer items-center rounded-rs-lg transition-[background-color,color,transform] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-out)]",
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
														: "text-[var(--rs-ink-muted)] hover:bg-[var(--rs-brand-tint-2)] hover:text-[var(--rs-ink)]",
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
													expanded ? "rs-text-subhead" : "rs-text-caption"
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
			</div>

			{bottomItem && (
				<button
					type="button"
					aria-label={bottomItem.label}
					title={bottomItem.label}
					aria-current={bottomItem.id === activeId ? "page" : undefined}
					onClick={() => {
						setFlyoutId(null);
						onSelect(bottomItem.id);
					}}
					className={cn(
						"flex cursor-pointer items-center transition-[background-color,color,transform] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-out)] active:scale-[0.95]",
						expanded
							? "min-h-11 w-full gap-2.5 rounded-rs-lg px-3 py-2 text-left"
							: "size-13 items-center justify-center rounded-rs-lg",
						bottomItem.id === activeId
							? "bg-[var(--rs-rail-active-bg)] text-[var(--rs-rail-active-fg)] shadow-[var(--rs-shadow-nav-pill)]"
							: "text-[var(--rs-ink-muted)] hover:bg-[var(--rs-brand-tint-2)] hover:text-[var(--rs-ink)]",
					)}
				>
					<span aria-hidden="true">
						{bottomItem.id === activeId && bottomItem.activeIcon
							? bottomItem.activeIcon
							: bottomItem.icon}
					</span>
					{expanded && (
						<span className="rs-text-subhead">{bottomItem.label}</span>
					)}
				</button>
			)}

			{/* EISD click-opened glass flyout */}
			{flyoutItem?.children && (
				<div
					role="menu"
					aria-label={flyoutItem.label}
					className="rs-glass-strong rs-flyout-enter absolute top-24 left-[calc(100%+var(--rs-space-3))] z-50 w-64 rounded-rs-xl p-2"
				>
					<p className="rs-text-eyebrow px-3 pt-2 pb-1.5 text-[var(--rs-ink-subtle)]">
						{flyoutItem.label}
					</p>
					<div className="flex flex-col gap-0.5">
						{flyoutItem.children.map((child) => {
							const isChildActive = child.id === activeId;
							return (
								<button
									key={child.id}
									type="button"
									role="menuitem"
									onClick={() => {
										setFlyoutId(null);
										onSelect(child.id);
									}}
									className={cn(
										"flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-rs-md px-2 py-1.5 text-left rs-text-callout font-semibold",
										"transition-[background-color,transform] duration-[var(--rs-dur-press)] active:scale-[0.98]",
										isChildActive
											? "bg-[var(--rs-brand-tint)] font-bold text-[var(--rs-brand-ink)]"
											: "text-[var(--rs-ink)] hover:bg-[var(--rs-brand-tint)]",
									)}
								>
									{child.icon && (
										<span
											className={cn(
												"inline-flex size-9 shrink-0 items-center justify-center rounded-rs-sm",
												isChildActive
													? "bg-[var(--rs-brand)] text-[var(--rs-on-brand)]"
													: "bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]",
											)}
											aria-hidden="true"
										>
											{child.icon}
										</span>
									)}
									<span>{child.label}</span>
								</button>
							);
						})}
					</div>
				</div>
			)}
		</aside>
	);
}
