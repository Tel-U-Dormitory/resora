"use client";

import { ArrowLeft, CaretRight, Megaphone } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export interface BreadcrumbItem {
	label: string;
	href?: string;
	onClick?: () => void;
}

export interface TopBarProps {
	title: string;
	breadcrumbs?: readonly BreadcrumbItem[];
	onBack?: () => void;
	backLabel?: string;
	contextSlot?: React.ReactNode;
	searchSlot?: React.ReactNode;
	announcementCount?: number;
	onAnnouncementClick?: () => void;
	announcementLabel?: string;
	accountSlot?: React.ReactNode;
	className?: string;
}

export function TopBar({
	title,
	breadcrumbs,
	onBack,
	backLabel = "Kembali",
	contextSlot,
	searchSlot,
	announcementCount,
	onAnnouncementClick,
	announcementLabel = "Pengumuman",
	accountSlot,
	className,
}: TopBarProps) {
	return (
		<header
			className={cn(
				"sticky top-0 z-30 flex h-[var(--rs-topbar-h-sm)] w-full items-center justify-between gap-3 px-4 md:h-[var(--rs-topbar-h-lg)] md:px-6",
				className,
			)}
		>
			{/* Left: Mobile back + title, Desktop glass breadcrumb pill */}
			<div className="flex min-w-0 items-center gap-2.5">
				{onBack && (
					<button
						type="button"
						onClick={onBack}
						aria-label={backLabel}
						className="inline-flex size-11 min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] text-[var(--rs-ink)] hover:bg-[var(--rs-brand-tint-2)]"
					>
						<ArrowLeft size={20} weight="bold" aria-hidden="true" />
					</button>
				)}

				<span className="rs-text-title-3 truncate text-[var(--rs-ink)] md:hidden">
					{title}
				</span>

				<nav
					aria-label="Lokasi"
					className="rs-glass hidden items-center gap-1.5 rounded-rs-full px-4 py-2 md:inline-flex"
				>
					{breadcrumbs && breadcrumbs.length > 0 ? (
						<ol className="m-0 flex list-none items-center gap-1.5 p-0">
							{breadcrumbs.map((crumb, index) => {
								const isLast = index === breadcrumbs.length - 1;
								return (
									<li
										key={crumb.label}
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
												className="rs-text-footnote font-bold text-[var(--rs-ink)]"
											>
												{crumb.label}
											</span>
										) : crumb.href ? (
											<a
												href={crumb.href}
												className="rs-text-footnote text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]"
											>
												{crumb.label}
											</a>
										) : (
											<button
												type="button"
												onClick={crumb.onClick}
												className="rs-text-footnote cursor-pointer text-[var(--rs-ink-muted)] hover:text-[var(--rs-ink)]"
											>
												{crumb.label}
											</button>
										)}
									</li>
								);
							})}
						</ol>
					) : (
						<span className="rs-text-footnote font-bold text-[var(--rs-ink)]">
							{title}
						</span>
					)}
				</nav>
			</div>

			{/* Right: Context, Search (desktop), Pengumuman, Account */}
			<div className="flex shrink-0 items-center gap-2">
				{contextSlot && (
					<div className="hidden lg:inline-flex">{contextSlot}</div>
				)}
				{searchSlot && (
					<div className="hidden md:inline-flex">{searchSlot}</div>
				)}
				{onAnnouncementClick && (
					<button
						type="button"
						onClick={onAnnouncementClick}
						aria-label={
							typeof announcementCount === "number" && announcementCount > 0
								? `${announcementLabel}, ${announcementCount > 99 ? "99+" : announcementCount} baru`
								: announcementLabel
						}
						className="rs-glass relative inline-flex size-11 min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink)] hover:bg-[var(--rs-brand-tint-2)]"
					>
						<Megaphone size={20} weight="regular" aria-hidden="true" />
						{typeof announcementCount === "number" && announcementCount > 0 && (
							<span
								aria-hidden="true"
								className="rs-tabular rs-text-caption absolute -top-0.5 -right-0.5 inline-flex min-w-5 items-center justify-center rounded-rs-full bg-[var(--rs-danger-ink)] px-1 text-[var(--rs-on-brand)]"
							>
								{announcementCount > 99 ? "99+" : announcementCount}
							</span>
						)}
					</button>
				)}
				{accountSlot}
			</div>
		</header>
	);
}
