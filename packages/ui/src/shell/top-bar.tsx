"use client";

import { ArrowLeft, CaretRight } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

export interface BreadcrumbItem {
	label: string;
	href?: string;
	onClick?: () => void;
}

export interface TopBarKabar {
	jenis: string;
	label: string;
	testId: string;
	icon: React.ReactNode;
	jumlah?: number;
}

export interface TopBarProps {
	title: string;
	compact?: boolean;
	logoSlot?: React.ReactNode;
	breadcrumbs?: readonly BreadcrumbItem[];
	breadcrumbSuffix?: React.ReactNode;
	onBack?: () => void;
	backLabel?: string;
	contextSlot?: React.ReactNode;
	searchSlot?: React.ReactNode;
	/** Pintu kabar (Inbox, Pengumuman) dengan jumlah yang belum dibaca. */
	kabar?: readonly TopBarKabar[];
	onKabar?: (jenis: string) => void;
	accountSlot?: React.ReactNode;
	className?: string;
}

/**
 * EISD-exact TopBar:
 * - Mobile (<768px): crisp squircle logo tile (or back button) on left, bell + compact account pill on right.
 * - Desktop (>=768px): floating glass breadcrumb pill on left, context pill + bell + account pill on right.
 */
export function TopBar({
	title,
	compact,
	logoSlot,
	breadcrumbs,
	breadcrumbSuffix,
	onBack,
	backLabel = "Kembali",
	contextSlot,
	searchSlot,
	kabar = [],
	onKabar,
	accountSlot,
	className,
}: TopBarProps) {
	const [scrolled, setScrolled] = React.useState(false);
	const [showTitle, setShowTitle] = React.useState(false);
	React.useEffect(() => {
		const update = () => {
			setScrolled(window.scrollY > 8);
			setShowTitle(window.scrollY > 84);
		};
		update();
		window.addEventListener("scroll", update, { passive: true });
		return () => window.removeEventListener("scroll", update);
	}, []);
	return (
		<>
			<div
				aria-hidden="true"
				data-testid="topbar-scroll-blur"
				className={cn(
					"rs-topbar-backdrop pointer-events-none fixed inset-x-0 top-0 z-20 h-[calc(var(--rs-topbar-h-sm)+1.25rem)] transition-opacity duration-[var(--rs-dur-base)] ease-[var(--rs-ease-out)] md:h-[calc(var(--rs-topbar-h-lg)+1.5rem)]",
					scrolled ? "opacity-100" : "opacity-0",
				)}
			/>
			<header
				data-scrolled={scrolled ? "true" : "false"}
				data-ringkas={compact ? "true" : "false"}
				className={cn(
					"k-bilah-atas sticky top-0 z-30 flex h-[var(--rs-topbar-h-sm)] w-full items-center justify-between gap-3 px-4 md:h-[var(--rs-topbar-h-lg)] md:px-6",
					className,
				)}
			>
				<div className="relative z-10 flex min-w-0 items-center gap-2.5">
					{onBack && (
						<button
							type="button"
							onClick={onBack}
							aria-label={backLabel}
							className="inline-flex size-11 min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-rs-md border border-[var(--rs-glass-edge)] bg-[var(--rs-surface)] text-[var(--rs-ink)] shadow-[var(--rs-shadow-logo)] transition-transform duration-[var(--rs-dur-press)] active:scale-[0.96] md:hidden"
						>
							<ArrowLeft size={20} weight="bold" aria-hidden="true" />
						</button>
					)}
					{onBack ? null : logoSlot ? (
						<div className="md:hidden">{logoSlot}</div>
					) : (
						<span className="rs-text-card-title truncate text-[var(--rs-ink)] md:hidden">
							{title}
						</span>
					)}
					{(logoSlot || onBack) && (
						<span
							aria-hidden="true"
							data-tampil={showTitle ? "true" : "false"}
							className="k-judul-gulir rs-text-card-title"
						>
							{title}
						</span>
					)}
					<nav
						aria-label="Lokasi"
						className="rs-glass hidden h-11 items-center gap-1.5 rounded-rs-full px-4.5 md:inline-flex"
					>
						{breadcrumbs && breadcrumbs.length > 0 ? (
							<ol className="m-0 flex list-none items-center gap-1.5 p-0">
								{breadcrumbs.map((crumb, index) => {
									const isLast = index === breadcrumbs.length - 1;
									return (
										<li
											key={`${index}-${crumb.label}`}
											className="inline-flex items-center gap-1.5"
										>
											{index > 0 && (
												<CaretRight
													size={12}
													weight="bold"
													className="text-[var(--rs-ink-subtle)]"
													aria-hidden="true"
												/>
											)}
											{isLast ? (
												<span
													aria-current="page"
													className="rs-text-crumb max-w-64 truncate text-[var(--rs-ink)]"
												>
													{crumb.label}
												</span>
											) : crumb.href ? (
												<a
													href={crumb.href}
													className="rs-text-crumb max-w-64 truncate text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]"
												>
													{crumb.label}
												</a>
											) : (
												<button
													type="button"
													onClick={crumb.onClick}
													className="rs-text-crumb max-w-64 cursor-pointer truncate text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]"
												>
													{crumb.label}
												</button>
											)}
										</li>
									);
								})}
							</ol>
						) : (
							<span
								aria-current="page"
								className="rs-text-crumb max-w-64 truncate text-[var(--rs-ink)]"
							>
								{title}
							</span>
						)}
						{breadcrumbSuffix && (
							<span className="rs-text-crumb ml-2 inline-flex items-center gap-2 border-[var(--rs-line)] border-l pl-3 text-[var(--rs-ink-muted)]">
								{breadcrumbSuffix}
							</span>
						)}
					</nav>
				</div>
				<div className="relative z-10 flex shrink-0 items-center gap-2">
					{contextSlot && (
						<div className="hidden lg:inline-flex">{contextSlot}</div>
					)}
					{searchSlot && (
						<div className="hidden md:inline-flex">{searchSlot}</div>
					)}
					{kabar.map(
						({
							jenis,
							label: announcementLabel,
							icon,
							testId,
							jumlah: announcementCount,
						}) => (
							<button
								key={jenis}
								type="button"
								data-testid={testId}
								aria-haspopup="dialog"
								onClick={() => onKabar?.(jenis)}
								aria-label={
									typeof announcementCount === "number" && announcementCount > 0
										? `${announcementLabel}, ${announcementCount > 99 ? "99+" : announcementCount} baru`
										: announcementLabel
								}
								className="rs-glass relative inline-flex size-11 min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint-2)] active:scale-[0.96]"
							>
								{icon}
								{typeof announcementCount === "number" &&
									announcementCount > 0 && (
										<span
											aria-hidden="true"
											className="rs-tabular rs-text-label absolute -top-0.5 -right-0.5 inline-flex min-w-5 items-center justify-center rounded-rs-full bg-[var(--rs-danger-ink)] px-1 text-[var(--rs-on-brand)]"
										>
											{announcementCount > 99 ? "99+" : announcementCount}
										</span>
									)}
							</button>
						),
					)}
					{accountSlot}
				</div>
			</header>
		</>
	);
}
