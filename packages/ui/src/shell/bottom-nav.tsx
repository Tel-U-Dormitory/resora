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
 * EISD-exact floating mobile bottom nav (4 tabs with smooth sliding glass pill)
 * + separate round liquid-glass Menu cepat button & unified glass popup card.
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
	const tabListRef = React.useRef<HTMLDivElement>(null);
	const tabButtonRefs = React.useRef<Record<string, HTMLButtonElement | null>>(
		{},
	);
	const [pillRect, setPillRect] = React.useState<{
		left: number;
		width: number;
	} | null>(null);
	const menuId = React.useId();

	const hasQuickMenu = quickActions.length > 0;
	const isOnQuickItem = quickActions.some((item) => item.isCurrent);

	// Measure active tab to drive smooth sliding glass-pill indicator
	React.useEffect(() => {
		const updatePill = () => {
			const activeEl = tabButtonRefs.current[activeTabId];
			if (!activeEl) return;
			setPillRect({
				left: activeEl.offsetLeft,
				width: activeEl.offsetWidth,
			});
		};
		updatePill();
		window.addEventListener("resize", updatePill);
		return () => window.removeEventListener("resize", updatePill);
	}, [activeTabId, tabs]);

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
					className="fixed inset-0 z-40 border-0 bg-transparent p-0"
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
				{/* Floating 4-tab glass pill with smooth sliding indicator */}
				<div
					ref={tabListRef}
					className="rs-glass-nav pointer-events-auto relative inline-flex h-[var(--rs-nav-h)] items-center gap-0.5 rounded-rs-full px-1.25"
				>
					{pillRect && (
						<span
							aria-hidden="true"
							style={{
								transform: `translateX(${pillRect.left}px)`,
								width: `${pillRect.width}px`,
							}}
							className="pointer-events-none absolute top-1.25 bottom-1.25 left-0 z-0 rounded-rs-full bg-[var(--rs-nav-pill-bg)] shadow-[var(--rs-shadow-nav-pill)] transition-[transform,width] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)]"
						/>
					)}
					{tabs.map((tab) => {
						const isActive = tab.id === activeTabId;
						return (
							<button
								key={tab.id}
								ref={(el) => {
									tabButtonRefs.current[tab.id] = el;
								}}
								type="button"
								aria-current={isActive ? "page" : undefined}
								onClick={() => {
									setMenuOpen(false);
									onTabSelect(tab.id);
								}}
								className={cn(
									"relative z-10 inline-flex h-13 min-h-11 min-w-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-rs-full px-2.5",
									"transition-[color,transform] duration-[var(--rs-dur-press)] ease-[var(--rs-ease-out)]",
									"active:scale-[0.96]",
									isActive
										? "text-[var(--rs-nav-active-fg)]"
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

				{/* Separate round Menu cepat button + EISD unified translucent indigo popup */}
				{hasQuickMenu && (
					<div className="pointer-events-auto relative">
						{menuOpen && (
							<div
								id={menuId}
								role="menu"
								aria-label={quickMenuAriaLabel}
								className="rs-quick-menu absolute right-0 bottom-[calc(var(--rs-fab-size)+var(--rs-space-3))] flex min-w-52 flex-col gap-1 rounded-rs-xl p-2"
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
										className={cn(
											"rs-quick-item flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-rs-md px-3.5 py-2 text-left rs-text-callout font-semibold whitespace-nowrap",
											"transition-[background-color,transform] duration-[var(--rs-dur-press)] active:scale-[0.97]",
											item.isCurrent
												? "bg-[var(--rs-quick-menu-hover)] font-bold"
												: "hover:bg-[var(--rs-quick-menu-hover)]",
										)}
									>
										<span className="inline-flex shrink-0" aria-hidden="true">
											{item.icon}
										</span>
										<span>{item.label}</span>
									</button>
								))}
								{onManageQuickMenu && (
									<>
										<div
											aria-hidden="true"
											className="my-1 h-px bg-[var(--rs-quick-menu-border)]"
										/>
										<button
											type="button"
											role="menuitem"
											style={getStaggerStyle(quickActions.length)}
											onClick={() => {
												setMenuOpen(false);
												onManageQuickMenu();
											}}
											className="rs-quick-item flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-rs-md px-3.5 py-2 text-left rs-text-callout font-semibold whitespace-nowrap hover:bg-[var(--rs-quick-menu-hover)]"
										>
											<span className="inline-flex shrink-0" aria-hidden="true">
												<SlidersHorizontal size={18} weight="bold" />
											</span>
											<span>{manageQuickMenuLabel}</span>
										</button>
									</>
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
								"transition-transform duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)] active:scale-[0.94]",
								isOnQuickItem || menuOpen
									? "shadow-[var(--rs-shadow-fab-active)]"
									: "shadow-[var(--rs-shadow-fab)]",
							)}
						>
							<span
								aria-hidden="true"
								className={cn(
									"inline-flex transition-transform duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)]",
									menuOpen && "rotate-90",
								)}
							>
								{menuOpen ? (
									<X size={24} weight="bold" />
								) : (
									<SquaresFour size={24} weight="fill" />
								)}
							</span>
						</button>
					</div>
				)}
			</nav>
		</>
	);
}
