"use client";

import { SlidersHorizontal, SquaresFour, X } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { getStaggerStyle } from "@resora/ui/motion";
import * as React from "react";

export interface BottomNavTab {
	id: string;
	label: string;
	icon: React.ReactNode;
	activeIcon?: React.ReactNode;
	href?: string;
	badge?: number;
}

export interface QuickActionItem {
	id: string;
	label: string;
	icon: React.ReactNode;
	isCurrent?: boolean;
	onSelect: () => void;
}

export interface BottomNavProps {
	tabs: readonly BottomNavTab[];
	activeTabId: string;
	onTabSelect: (tabId: string) => void;
	quickActions?: readonly QuickActionItem[];
	onManageQuickMenu?: () => void;
	manageQuickMenuLabel?: string;
	navAriaLabel?: string;
	quickMenuAriaLabel?: string;
	hidden?: boolean;
	className?: string;
}

/**
 * Floating mobile bottom nav (4 tabs) + separate round Menu cepat speed-dial.
 * Strictly follows 05-Visual-Design-Specification.md §10.
 */
export function BottomNav({
	tabs,
	activeTabId,
	onTabSelect,
	quickActions = [],
	onManageQuickMenu,
	manageQuickMenuLabel = "Atur menu",
	navAriaLabel = "Navigasi mobile",
	quickMenuAriaLabel = "Menu cepat",
	hidden = false,
	className,
}: BottomNavProps) {
	const [menuOpen, setMenuOpen] = React.useState(false);
	const triggerRef = React.useRef<HTMLButtonElement>(null);
	const firstItemRef = React.useRef<HTMLButtonElement>(null);
	const menuId = React.useId();

	const hasQuickMenu = quickActions.length > 0;
	const isOnQuickItem = quickActions.some((item) => item.isCurrent);

	React.useEffect(() => {
		if (!menuOpen) return;
		firstItemRef.current?.focus();
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.preventDefault();
				setMenuOpen(false);
				triggerRef.current?.focus();
			}
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [menuOpen]);

	if (hidden) return null;

	return (
		<>
			{menuOpen && hasQuickMenu && (
				<button
					type="button"
					tabIndex={-1}
					aria-label="Tutup menu cepat"
					onClick={() => {
						setMenuOpen(false);
						triggerRef.current?.focus();
					}}
					className="rs-scrim fixed inset-0 z-40 border-0 p-0 transition-opacity duration-[var(--rs-dur-scrim)] ease-[var(--rs-ease-out)]"
				/>
			)}

			<nav
				aria-label={navAriaLabel}
				className={cn(
					"pointer-events-none fixed inset-x-3.5 z-50 flex items-center justify-center gap-2.5",
					"bottom-[calc(var(--rs-space-3)+env(safe-area-inset-bottom))]",
					className,
				)}
			>
				{/* Floating 4-tab glass pill */}
				<div className="rs-glass-nav pointer-events-auto inline-flex h-[var(--rs-nav-h)] items-center gap-0.5 rounded-rs-full px-1.25">
					{tabs.map((tab) => {
						const isActive = tab.id === activeTabId;
						return (
							<button
								key={tab.id}
								type="button"
								aria-current={isActive ? "page" : undefined}
								onClick={() => {
									setMenuOpen(false);
									onTabSelect(tab.id);
								}}
								className={cn(
									"relative inline-flex h-13 min-h-11 min-w-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-rs-full px-2.5",
									"transition-[background-color,color,box-shadow,transform] duration-[var(--rs-dur-base)] ease-[var(--rs-ease-out)]",
									"active:scale-[0.97]",
									isActive
										? "bg-[var(--rs-nav-pill-bg)] text-[var(--rs-nav-active-fg)] shadow-[var(--rs-shadow-nav-pill)]"
										: "text-[var(--rs-nav-fg)] hover:text-[var(--rs-ink)]",
								)}
							>
								<span className="relative inline-flex" aria-hidden="true">
									{isActive && tab.activeIcon ? tab.activeIcon : tab.icon}
									{typeof tab.badge === "number" && tab.badge > 0 && (
										<span className="absolute -top-1 -right-1.5 size-2 rounded-rs-full bg-[var(--rs-danger-ink)]" />
									)}
								</span>
								<span className="rs-text-caption whitespace-nowrap">
									{tab.label}
								</span>
							</button>
						);
					})}
				</div>

				{/* Separate round Menu cepat button (hidden when role has 0 actions) */}
				{hasQuickMenu && (
					<div className="pointer-events-auto relative">
						{menuOpen && (
							<div
								id={menuId}
								role="menu"
								aria-label={quickMenuAriaLabel}
								className="absolute right-0 bottom-[calc(var(--rs-fab-size)+var(--rs-space-3))] flex flex-col-reverse items-end gap-3"
							>
								{quickActions.map((item, index) => (
									<button
										key={item.id}
										ref={index === 0 ? firstItemRef : undefined}
										type="button"
										role="menuitem"
										style={getStaggerStyle(index)}
										onClick={() => {
											setMenuOpen(false);
											item.onSelect();
										}}
										className="group flex cursor-pointer items-center gap-2.5 transition-[transform,opacity] duration-[var(--rs-dur-popup)] ease-[var(--rs-ease-spring)]"
									>
										<span className="rs-text-subhead whitespace-nowrap rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] px-3.5 py-2 font-bold text-[var(--rs-ink)] shadow-[var(--rs-shadow-1)]">
											{item.label}
										</span>
										<span
											className={cn(
												"inline-flex size-12 shrink-0 items-center justify-center rounded-rs-full shadow-[var(--rs-shadow-2)]",
												item.isCurrent
													? "bg-[var(--rs-brand)] text-[var(--rs-on-brand)]"
													: "border border-[var(--rs-brand-tint-2)] bg-[var(--rs-surface)] text-[var(--rs-brand-ink)]",
											)}
											aria-hidden="true"
										>
											{item.icon}
										</span>
									</button>
								))}
								{onManageQuickMenu && (
									<button
										type="button"
										role="menuitem"
										style={getStaggerStyle(quickActions.length)}
										onClick={() => {
											setMenuOpen(false);
											onManageQuickMenu();
										}}
										className="flex cursor-pointer items-center gap-2.5 pr-1.5"
									>
										<span className="rs-text-footnote whitespace-nowrap rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] px-3 py-1.5 text-[var(--rs-ink-muted)] shadow-[var(--rs-shadow-1)]">
											{manageQuickMenuLabel}
										</span>
										<span
											className="inline-flex size-9 shrink-0 items-center justify-center rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] text-[var(--rs-ink-muted)] shadow-[var(--rs-shadow-1)]"
											aria-hidden="true"
										>
											<SlidersHorizontal size={16} weight="bold" />
										</span>
									</button>
								)}
							</div>
						)}

						<button
							ref={triggerRef}
							type="button"
							aria-label={quickMenuAriaLabel}
							aria-haspopup="menu"
							aria-expanded={menuOpen}
							aria-controls={menuOpen ? menuId : undefined}
							onClick={() => setMenuOpen((prev) => !prev)}
							className={cn(
								"inline-flex size-[var(--rs-fab-size)] min-h-12 min-w-12 cursor-pointer items-center justify-center rounded-rs-full",
								"bg-[image:var(--rs-fab-bg)] text-[var(--rs-fab-fg)]",
								"transition-transform duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)] active:scale-[0.95]",
								isOnQuickItem
									? "shadow-[var(--rs-shadow-fab-active)]"
									: "shadow-[var(--rs-shadow-fab)]",
							)}
						>
							{menuOpen ? (
								<X size={24} weight="bold" aria-hidden="true" />
							) : (
								<SquaresFour size={24} weight="fill" aria-hidden="true" />
							)}
						</button>
					</div>
				)}
			</nav>
		</>
	);
}
