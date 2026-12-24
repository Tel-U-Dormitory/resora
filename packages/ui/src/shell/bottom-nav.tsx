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
	/** Butir "Semua layanan" di menu cepat. */
	semuaLayanan?: Omit<QuickActionItem, "id" | "label">;
	/** Halaman yang terbuka ada di balik menu cepat. */
	menuAktif?: boolean;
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
/** Menu cepat keluar dari tombolnya seperti gelembung: menetes, lehernya putus, lalu mengembang jadi panel kaca. Menutup memutar balik gerak yang sama. */
function useGelembung(
	wadah: React.RefObject<HTMLElement | null>,
	buka: boolean,
) {
	const gerak = React.useRef<Animation[] | null>(null);
	const awal = React.useRef(true);
	React.useLayoutEffect(() => {
		if (awal.current) {
			awal.current = false;
			return;
		}
		if (gerak.current) {
			for (const a of gerak.current) a.updatePlaybackRate(buka ? 1 : -1.4);
			return;
		}
		const panel = wadah.current?.querySelector<HTMLElement>(".rs-quick-menu");
		const cair = wadah.current?.querySelector<HTMLElement>(".k-cair");
		const [bulat, tetes] = [...(cair?.children ?? [])] as HTMLElement[];
		if (
			!panel ||
			!cair ||
			!bulat ||
			!tetes ||
			document.documentElement.classList.contains("lite") ||
			matchMedia("(prefers-reduced-motion: reduce)").matches
		)
			return;
		const [l, t, d] = [
			panel.offsetWidth,
			panel.offsetHeight,
			bulat.offsetWidth,
		];
		cair.style.width = `${l + 48}px`;
		cair.style.height = `${t + d + 64}px`;
		const naik = `${24 + d + 16}px`;
		const lingkaran = `inset(${t - d}px 0 0 ${l - d}px round ${d / 2}px)`;
		const mulur = "cubic-bezier(0.2, 0.55, 0.4, 1)";
		const kembang = "cubic-bezier(0.2, 0.85, 0.3, 1)";
		const main = (e: HTMLElement, k: Keyframe[]) =>
			e.animate(k, { duration: 700, fill: "both" });
		const semua = [
			main(tetes, [
				{
					bottom: "24px",
					width: `${d}px`,
					height: `${d}px`,
					borderRadius: `${d / 2}px`,
					background: "var(--rs-brand)",
					easing: mulur,
				},
				{
					bottom: naik,
					width: `${d}px`,
					height: `${d}px`,
					borderRadius: `${d / 2}px`,
					background:
						"color-mix(in srgb, var(--rs-brand) 45%, var(--rs-surface))",
					offset: 0.34,
					easing: kembang,
				},
				{
					bottom: naik,
					width: `${l}px`,
					height: `${t}px`,
					borderRadius: "28px",
					background: "var(--rs-surface)",
				},
			]),
			main(bulat, [
				{ scale: 1 },
				{ scale: 1, offset: 0.16 },
				{ scale: 0.78, offset: 0.42 },
				{ scale: 0.78 },
			]),
			main(cair, [
				{ opacity: 0.88 },
				{ opacity: 0.88, offset: 0.55 },
				{ opacity: 0, offset: 0.85 },
				{ opacity: 0 },
			]),
			main(panel, [
				{ clipPath: lingkaran, opacity: 0, visibility: "visible" },
				{
					clipPath: lingkaran,
					opacity: 0,
					visibility: "visible",
					offset: 0.34,
					easing: kembang,
				},
				{ opacity: 1, offset: 0.52 },
				{
					clipPath: "inset(0 0 0 0 round 28px)",
					opacity: 1,
					visibility: "visible",
				},
			]),
		];
		gerak.current = semua;
		if (!buka)
			for (const a of semua) {
				a.currentTime = 700;
				a.playbackRate = -1.4;
			}
		(semua[0] as Animation).onfinish = () => {
			for (const a of semua) a.cancel();
			gerak.current = null;
		};
	}, [buka]);
}

export function BottomNav({
	tabs,
	activeTabId,
	currentTabId,
	onTabSelect,
	quickActions = [],
	semuaLayanan,
	menuAktif = false,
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
	const tundaRef = React.useRef<ReturnType<typeof setTimeout>>(undefined);
	const lensaRef = React.useRef<HTMLSpanElement>(null);
	const lepasRef = React.useRef<number | null>(null);
	const letakIkon = React.useRef<Record<string, number>>({});
	const selectTab = (id: string) => {
		setMenuOpen(false);
		if (id === realId) return;
		setPendingId(id);
		// Animasi mulai lebih dulu; merender halaman baru tidak boleh menahannya.
		clearTimeout(tundaRef.current);
		requestAnimationFrame(() => {
			tundaRef.current = setTimeout(() => onTabSelect(id), 16);
		});
	};
	const hasQuickMenu = quickActions.length > 0 || Boolean(semuaLayanan);
	// Hanya ada Layanan di menu: tombolnya langsung ke sana, tanpa membuka menu satu butir.
	const langsung = quickActions.length === 0;
	const isOnQuickItem =
		menuAktif || quickActions.some((item) => item.isCurrent);
	const tabIds = React.useMemo(() => tabs.map((t) => t.id), [tabs]);
	const {
		trackRef,
		setItemRef,
		pillBounds,
		isLensActive,
		lensReady,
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
		onLepas: (x) => {
			lepasRef.current = x;
		},
	});
	// Tata letak langsung jadi, lalu tiap ikon dan lensa digeser dari letak lamanya. Hanya
	// transform yang bergerak, jadi tetap mulus walau halaman baru sedang dirender.
	React.useLayoutEffect(() => {
		const track = trackRef.current;
		if (isLensActive || !track?.offsetWidth) return;
		const diam =
			document.documentElement.classList.contains("lite") ||
			matchMedia("(prefers-reduced-motion: reduce)").matches;
		const geserKini = (el: HTMLElement) =>
			new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
		const jalankan = (el: HTMLElement, dari: string, ke: string) => {
			for (const a of el.getAnimations()) if (a.id === "tab") a.cancel();
			if (!diam && dari !== ke)
				el.animate(
					{ transform: [dari, ke] },
					{
						id: "tab",
						duration: 380,
						easing: "cubic-bezier(0.32, 0.72, 0, 1)",
					},
				);
		};
		for (const el of track.querySelectorAll<HTMLElement>("[data-tab]")) {
			const id = el.dataset.tab ?? "";
			const baru =
				el.offsetLeft +
				((el.firstElementChild as HTMLElement)?.offsetLeft ?? 0);
			const lama = letakIkon.current[id];
			letakIkon.current[id] = baru;
			if (lama !== undefined)
				jalankan(
					el,
					`translateX(${lama + geserKini(el) - baru}px)`,
					"translateX(0px)",
				);
		}
		const aktif = track.querySelector<HTMLElement>("[data-terbuka]");
		const lensa = lensaRef.current;
		if (aktif && lensa) {
			const lepas = lepasRef.current;
			const dari =
				lepas === null
					? `translateX(${geserKini(lensa)}px) scale(1)`
					: `translateX(${lepas - aktif.offsetWidth / 2}px) scale(1.06, 1.12)`;
			jalankan(lensa, dari, `translateX(${aktif.offsetLeft}px) scale(1)`);
		}
		lepasRef.current = null;
	}, [shownId, isLensActive]);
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
	const wadahCepat = React.useRef<HTMLDivElement>(null);
	const sudahSentuh = React.useRef(false);
	useGelembung(wadahCepat, menuOpen);
	if (hidden) return null;
	const activeRect =
		fallbackPos ?? (tabIds.includes(shownId) ? pillBounds : null);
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
					"k-nav-bawah pointer-events-none fixed inset-x-3.5 z-50 flex items-center justify-center gap-2.5",
					"bottom-[calc(var(--rs-space-3)+env(safe-area-inset-bottom))]",
					className,
				)}
			>
				<div
					ref={trackRef}
					style={{ "--n": tabs.length } as React.CSSProperties}
					data-glass-dragging={isLensActive ? "true" : "false"}
					{...trackHandlers}
					className="rs-glass-nav pointer-events-auto relative inline-flex h-[var(--rs-nav-h)] touch-none select-none items-center gap-0.5 overflow-visible rounded-rs-full px-1.25"
				>
					{activeRect && (
						<span
							ref={lensaRef}
							aria-hidden="true"
							data-glass-skip=""
							data-testid="bottom-nav-glass-pill"
							data-lensa={lensReady ? "terangkat" : "diam"}
							style={{
								transform: `translateX(${activeRect.left}px)`,
								width: `${activeRect.width}px`,
							}}
							className={cn(
								"pointer-events-none absolute top-1.25 bottom-1.25 left-0 z-0 rounded-rs-full",
								fallbackPos
									? "rs-glass-lens-active transition-[transform,width] duration-[var(--rs-dur-press)] ease-[var(--rs-ease-out)]"
									: "rs-nav-indicator k-lensa",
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
								data-tab={tab.id}
								data-terbuka={tab.id === shownId || undefined}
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
									{tab.badge !== undefined && tab.badge > 0 && (
										<span data-glass-skip="" className="k-angka-tab rs-tabular">
											{tab.badge > 99 ? "99+" : tab.badge}
										</span>
									)}
								</span>
								{/* Hanya tab aktif yang menampilkan teks; yang lain tetap terbaca pembaca layar. */}
								<span
									className="k-tab-teks rs-text-nav"
									data-glass-skip={tab.id === shownId ? undefined : ""}
								>
									{tab.label}
								</span>
								{tab.badge !== undefined && tab.badge > 0 && (
									<span className="sr-only" data-glass-skip="">
										{`, ${tab.badge} baru`}
									</span>
								)}
							</button>
						);
					})}
					{lensCanvas}
				</div>
				{hasQuickMenu && (
					<div
						ref={wadahCepat}
						className="k-cepat pointer-events-auto relative"
					>
						<svg aria-hidden="true" width={0} height={0} className="absolute">
							<filter
								id="k-cair"
								x="-5%"
								y="-5%"
								width="110%"
								height="110%"
								colorInterpolationFilters="sRGB"
							>
								<feGaussianBlur
									in="SourceGraphic"
									stdDeviation={9}
									result="kabur"
								/>
								{/* Ambang alfa: dua bentuk yang berdekatan menyatu seperti cairan. */}
								<feColorMatrix
									in="kabur"
									values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
									result="cair"
								/>
								<feSpecularLighting
									in="kabur"
									surfaceScale={7}
									specularConstant={0.9}
									specularExponent={26}
									lightingColor="#fff"
									result="kilau"
								>
									<feDistantLight azimuth={235} elevation={52} />
								</feSpecularLighting>
								<feComposite
									in="kilau"
									in2="cair"
									operator="in"
									result="kilau"
								/>
								<feMerge>
									<feMergeNode in="cair" />
									<feMergeNode in="kilau" />
								</feMerge>
							</filter>
						</svg>
						<div aria-hidden="true" className="k-cair">
							<i />
							<i />
						</div>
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
							{quickActions.length > 0 && (
								<div
									aria-hidden="true"
									className="my-1 h-px bg-[var(--rs-line)]"
								/>
							)}
							{semuaLayanan && (
								<button
									ref={quickActions.length ? undefined : firstItemRef}
									type="button"
									role="menuitem"
									aria-current={semuaLayanan.isCurrent ? "page" : undefined}
									style={
										{ "--rs-i": quickActions.length } as React.CSSProperties
									}
									onClick={() => {
										setMenuOpen(false);
										semuaLayanan.onSelect();
									}}
									className="rs-quick-item rs-text-menu flex min-h-11 w-full cursor-pointer items-center gap-3 whitespace-nowrap rounded-rs-md px-3.5 py-2 text-left hover:bg-[var(--rs-surface)]"
								>
									<span className="inline-flex shrink-0" aria-hidden="true">
										{semuaLayanan.icon}
									</span>
									<span>Semua layanan</span>
								</button>
							)}
							{onManageQuickMenu && (
								<>
									<button
										type="button"
										role="menuitem"
										style={
											{
												"--rs-i": quickActions.length + 1,
											} as React.CSSProperties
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
						<button
							ref={triggerRef}
							type="button"
							aria-label={langsung ? "Semua layanan" : quickMenuAriaLabel}
							aria-haspopup={langsung ? undefined : "menu"}
							data-aktif={isOnQuickItem}
							aria-expanded={langsung ? undefined : menuOpen}
							aria-controls={menuOpen ? menuId : undefined}
							onPointerDown={(e) => {
								// Menu bereaksi sejak disentuh, tidak menunggu jari diangkat.
								if (langsung || e.button !== 0) return;
								sudahSentuh.current = true;
								setMenuOpen((prev) => !prev);
							}}
							onClick={(e) => {
								// detail 0 = papan ketik atau pembaca layar.
								const lewati = sudahSentuh.current && e.detail > 0;
								sudahSentuh.current = false;
								if (!lewati)
									langsung && semuaLayanan
										? semuaLayanan.onSelect()
										: setMenuOpen((prev) => !prev);
							}}
							className={cn(
								"k-tombol-menu relative inline-flex size-[var(--rs-fab-size)] min-h-12 min-w-12 cursor-pointer items-center justify-center overflow-hidden rounded-rs-full",
								"bg-[var(--rs-glass-bg-thick)] backdrop-blur-xl",
								"transition-[transform,box-shadow] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)] active:scale-[0.94]",
								isOnQuickItem
									? "text-[var(--rs-fab-fg)] shadow-[var(--rs-shadow-fab-active)]"
									: "text-[var(--rs-fab-fg)] shadow-[var(--rs-shadow-fab)]",
							)}
						>
							<span
								aria-hidden="true"
								className={cn(
									"absolute inset-0 rounded-rs-full bg-[image:var(--rs-fab-bg)]",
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
