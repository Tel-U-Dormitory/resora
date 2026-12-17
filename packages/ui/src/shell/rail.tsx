"use client";

import { CaretRight } from "@phosphor-icons/react";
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
 * Floating glass navigation Rail (Medium 768–1199px, 96px) and collapsible
 * Sidebar (Expanded >=1200px, 256px) with click-opened glass flyout (03 & 05 §6).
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
	const flyoutItem = items.find((item) => item.id === flyoutId);

	React.useEffect(() => {
		if (!flyoutId) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				setFlyoutId(null);
			}
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [flyoutId]);

	return (
		<aside
			aria-label={ariaLabel}
			className={cn(
				"rs-glass fixed top-4 bottom-4 left-4 z-40 flex flex-col items-center justify-between rounded-rs-2xl py-4",
				expanded
					? "w-[var(--rs-sidebar-w)] items-stretch px-3"
					: "w-[var(--rs-rail-w)] px-2",
				className,
			)}
		>
			<div className="flex flex-col gap-4">
				<div
					className={cn(
						"flex items-center",
						expanded ? "gap-3 px-2" : "justify-center",
					)}
				>
					{logo}
				</div>

				<nav aria-label={ariaLabel} className="flex flex-col gap-1.5">
					{items.map((item) => {
						const hasChildren = Boolean(
							item.children && item.children.length > 0,
						);
						const isActive =
							item.id === activeId ||
							Boolean(item.children?.some((child) => child.id === activeId));
						const isFlyoutOpen = flyoutId === item.id;

						return (
							<div key={item.id} className="relative">
								<button
									type="button"
									aria-current={isActive ? "page" : undefined}
									aria-expanded={hasChildren ? isFlyoutOpen : undefined}
									onClick={() => {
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
										"flex w-full cursor-pointer items-center rounded-rs-lg transition-[background-color,color] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
										expanded
											? "min-h-11 justify-between gap-2.5 px-3 py-2 text-left"
											: "min-h-15 flex-col justify-center gap-1 px-1 py-2 text-center",
										isActive
											? "bg-[var(--rs-rail-active-bg)] text-[var(--rs-rail-active-fg)]"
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
										<CaretRight size={14} weight="bold" aria-hidden="true" />
									)}
								</button>
							</div>
						);
					})}
				</nav>
			</div>

			{bottomItem && (
				<button
					type="button"
					aria-current={bottomItem.id === activeId ? "page" : undefined}
					onClick={() => {
						setFlyoutId(null);
						onSelect(bottomItem.id);
					}}
					className={cn(
						"flex w-full cursor-pointer items-center rounded-rs-lg transition-[background-color,color] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
						expanded
							? "min-h-11 gap-2.5 px-3 py-2 text-left"
							: "min-h-15 flex-col justify-center gap-1 px-1 py-2 text-center",
						bottomItem.id === activeId
							? "bg-[var(--rs-rail-active-bg)] text-[var(--rs-rail-active-fg)]"
							: "text-[var(--rs-ink-muted)] hover:bg-[var(--rs-brand-tint-2)] hover:text-[var(--rs-ink)]",
					)}
				>
					<span aria-hidden="true">
						{bottomItem.id === activeId && bottomItem.activeIcon
							? bottomItem.activeIcon
							: bottomItem.icon}
					</span>
					<span className={expanded ? "rs-text-subhead" : "rs-text-caption"}>
						{bottomItem.label}
					</span>
				</button>
			)}

			{/* Click-opened glass flyout for nested navigation groups */}
			{flyoutItem?.children && (
				<div
					role="menu"
					aria-label={flyoutItem.label}
					className="rs-glass absolute top-16 left-[calc(100%+var(--rs-space-3))] z-50 w-60 rounded-rs-xl p-3"
				>
					<p className="rs-text-eyebrow mb-2 px-2 text-[var(--rs-ink-subtle)]">
						{flyoutItem.label}
					</p>
					<div className="flex flex-col gap-1">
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
										"rs-text-callout flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-rs-md px-2.5 py-2 text-left",
										isChildActive
											? "bg-[var(--rs-brand-tint)] font-bold text-[var(--rs-brand-ink)]"
											: "text-[var(--rs-ink)] hover:bg-[var(--rs-brand-tint-2)]",
									)}
								>
									{child.icon && (
										<span className="shrink-0" aria-hidden="true">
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
