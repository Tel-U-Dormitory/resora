"use client";

import { PencilSimple, SquaresFour, X } from "@phosphor-icons/react";
import { useLiquidGlassDrag } from "@resora/ui/lib/use-liquid-glass";
import { cn } from "@resora/ui/lib/utils";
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
	/** Tab yang cocok dengan rute (boleh ""); `activeTabId` bisa cadangan. */
	currentTabId?: string;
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
 * EISD-exact floating mobile bottom nav:
 * - 4 tabs with sliding `.glass-pill`
 * - Hold (>=100ms) or drag (>=4px) lifts the WebGL2 refractive Liquid-Glass droplet
 *   (magnification + chromatic RGB dispersion prism edge + spring physics) that bulges
 *   above/below the dock, tracks the finger smoothly, and snaps into the nearest tab.
 * - Separate round Menu cepat button + unified translucent indigo glass popup card + Atur menu
 */
export function BottomNav({
	tabs,
	activeTabId,
	currentTabId,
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

	// Pil langsung pindah saat diketuk (optimistis), tanpa menunggu rute baru
	// selesai dimuat; disetel ulang begitu rute benar-benar berganti.
	const [pendingId, setPendingId] = React.useState<string | null>(null);
	const realId = currentTabId ?? activeTabId;
	// biome-ignore lint/correctness/useExhaustiveDependencies: reset saat rute berganti.
	React.useEffect(() => {
		setPendingId(null);
	}, [realId]);
	const shownId = pendingId ?? activeTabId;
	const selectTab = (id: string) => {
		setMenuOpen(false);
		if (id === realId) return;
		setPendingId(id);
		onTabSelect(id);
	};

	const hasQuickMenu = quickActions.length > 0;
	const isOnQuickItem = quickActions.some((item) => item.isCurrent);
	const tabIds = React.useMemo(() => tabs.map((t) => t.id), [tabs]);

	const {
		trackRef,
		setItemRef,
		pillBounds,
		isLensActive,
		fallbackPos,
		displayedId,
		suppressClickRef,
		lensCanvas,
		trackHandlers,
	} = useLiquidGlassDrag({
		ids: tabIds,
		activeId: shownId,
		currentId: realId,
		axis: "x",
		trackPadding: 5,
		onSelect: selectTab,
	});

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

	const activeRect = fallbackPos ?? pillBounds;

	return (
		<>
			{hasQuickMenu && (
				<button
					type="button"
					tabIndex={-1}
					aria-label="Tutup menu cepat"
					data-open={menuOpen}
					onClick={() => {
						setMenuOpen(false);
						triggerRef.current?.focus();
					}}
					className="rs-quick-scrim fixed inset-0 z-40 border-0 p-0"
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
				{/* Floating 4-tab glass pill with WebGL2 refractive liquid-glass lens */}
				<div
					ref={trackRef}
					data-glass-dragging={isLensActive ? "true" : "false"}
					{...trackHandlers}
					className="rs-glass-nav pointer-events-auto relative inline-flex h-[var(--rs-nav-h)] touch-none select-none items-center gap-0.5 overflow-visible rounded-rs-full px-1.25"
				>
					{activeRect && (
						<span
							aria-hidden="true"
							data-glass-skip=""
							data-testid="bottom-nav-glass-pill"
							style={{
								transform: `translateX(${activeRect.left}px)`,
								width: `${activeRect.width}px`,
							}}
							className={cn(
								"pointer-events-none absolute top-1.25 bottom-1.25 left-0 z-0 rounded-rs-full",
								fallbackPos
									? "rs-glass-lens-active transition-[transform,width] duration-[var(--rs-dur-press)] ease-[var(--rs-ease-out)]"
									: "rs-nav-indicator bg-[var(--rs-nav-pill-bg)] shadow-[var(--rs-shadow-nav-pill)]",
							)}
						/>
					)}
					{tabs.map((tab) => {
						const isActive = tab.id === displayedId;
						const isRealActive = tab.id === activeTabId;
						return (
							<button
								key={tab.id}
								ref={setItemRef(tab.id)}
								type="button"
								aria-current={isRealActive ? "page" : undefined}
								onClick={() => {
									if (suppressClickRef.current) return;
									selectTab(tab.id);
								}}
								className={cn(
									"relative z-10 inline-flex h-13 min-h-11 min-w-12 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-rs-full px-2",
									"transition-[color,transform] duration-[var(--rs-dur-press)] ease-[var(--rs-ease-out)]",
									isLensActive ? "transition-none" : "active:scale-[0.95]",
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
								<span className="rs-text-nav whitespace-nowrap">
									{tab.label}
								</span>
							</button>
						);
					})}
					{lensCanvas}
				</div>

				{/* Separate round Menu cepat button + EISD unified translucent indigo popup */}
				{hasQuickMenu && (
					<div className="pointer-events-auto relative">
						{
							<div
								id={menuId}
								role="menu"
								aria-label={quickMenuAriaLabel}
								data-open={menuOpen}
								inert={!menuOpen}
								className="rs-quick-menu absolute right-0 bottom-[calc(var(--rs-fab-size)+var(--rs-space-3))] flex min-w-52 flex-col gap-1 p-2"
							>
								{quickActions.map((item, index) => (
									<button
										key={item.id}
										ref={index === 0 ? firstItemRef : undefined}
										type="button"
										role="menuitem"
										style={{ "--rs-i": index } as React.CSSProperties}
										onClick={() => {
											setMenuOpen(false);
											item.onSelect();
										}}
										className={cn(
											"rs-quick-item rs-text-menu flex min-h-11 w-full cursor-pointer items-center gap-3 whitespace-nowrap rounded-rs-md px-3.5 py-2 text-left",
											item.isCurrent
												? "rs-text-menu-current bg-[var(--rs-surface)] text-[var(--rs-nav-active-fg)]"
												: "hover:bg-[var(--rs-surface)]",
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
											className="my-1 h-px bg-[var(--rs-line)]"
										/>
										<button
											type="button"
											role="menuitem"
											style={
												{ "--rs-i": quickActions.length } as React.CSSProperties
											}
											onClick={() => {
												setMenuOpen(false);
												onManageQuickMenu();
											}}
											className="rs-quick-item rs-text-menu flex min-h-11 w-full cursor-pointer items-center gap-3 whitespace-nowrap rounded-rs-md px-3.5 py-2 text-left hover:bg-[var(--rs-surface)]"
										>
											<span className="inline-flex shrink-0" aria-hidden="true">
												<PencilSimple size={18} weight="bold" />
											</span>
											<span>{manageQuickMenuLabel}</span>
										</button>
									</>
								)}
							</div>
						}

						<button
							ref={triggerRef}
							type="button"
							aria-label={quickMenuAriaLabel}
							aria-haspopup="menu"
							aria-expanded={menuOpen}
							aria-controls={menuOpen ? menuId : undefined}
							onClick={() => setMenuOpen((prev) => !prev)}
							className={cn(
								"relative inline-flex size-[var(--rs-fab-size)] min-h-12 min-w-12 cursor-pointer items-center justify-center overflow-hidden rounded-rs-full",
								"bg-[var(--rs-glass-bg-thick)] backdrop-blur-xl",
								"transition-[transform,box-shadow] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)] active:scale-[0.94]",
								menuOpen
									? "text-[var(--rs-nav-active-fg)] shadow-[var(--rs-shadow-2)]"
									: isOnQuickItem
										? "text-[var(--rs-fab-fg)] shadow-[var(--rs-shadow-fab-active)]"
										: "text-[var(--rs-fab-fg)] shadow-[var(--rs-shadow-fab)]",
							)}
						>
							{/* Lapisan merah memudar saat menu terbuka: tombol "meleleh" jadi kaca. */}
							<span
								aria-hidden="true"
								className={cn(
									"absolute inset-0 rounded-rs-full bg-[image:var(--rs-fab-bg)] transition-opacity duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)]",
									menuOpen ? "opacity-0" : "opacity-100",
								)}
							/>
							<span
								aria-hidden="true"
								className={cn(
									"absolute inline-flex transition-[transform,opacity] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)]",
									menuOpen
										? "-rotate-90 scale-50 opacity-0"
										: "rotate-0 scale-100 opacity-100",
								)}
							>
								<SquaresFour size={24} weight="fill" />
							</span>
							<span
								aria-hidden="true"
								className={cn(
									"absolute inline-flex transition-[transform,opacity] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)]",
									menuOpen
										? "rotate-0 scale-100 opacity-100"
										: "rotate-90 scale-50 opacity-0",
								)}
							>
								<X size={24} weight="bold" />
							</span>
						</button>
					</div>
				)}
			</nav>
		</>
	);
}
