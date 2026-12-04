"use client";

import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Screen scaffold (Design System 2.0 §3). Below 1200px it renders a sticky
 * 56px top app bar; on desktop the same markup becomes an inline page header.
 * `back` turns the screen into a child screen with a leading back button.
 */
export function Page({
	title,
	subtitle,
	back,
	onBack,
	actions,
	toolbar,
	banner,
	fab,
	task,
	children,
	className,
}: {
	title: string;
	subtitle?: ReactNode;
	/** Route to return to; `true` uses history back with a dashboard fallback. */
	back?: Route | true;
	/** Optional in-memory back handler (overrides router back when provided). */
	onBack?: () => void;
	/** At most two icon actions plus overflow; use `AppBarAction`. */
	actions?: ReactNode;
	/** Segmented control or chip row pinned under the app bar. */
	toolbar?: ReactNode;
	/** Offline/stale notice shown under the bar. */
	banner?: ReactNode;
	/** Single primary action; floats above the navbar on mobile. */
	fab?: ReactNode;
	/** Full-screen task (compose/fill): hides the bottom navbar on mobile so
	 * the screen's own sticky submit bar sits on the bottom edge. */
	task?: boolean;
	children: ReactNode;
	className?: string;
}) {
	const sentinel = useRef<HTMLSpanElement>(null);
	const [scrolled, setScrolled] = useState(false);
	useEffect(() => {
		const node = sentinel.current;
		if (!node || typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver(([entry]) =>
			setScrolled(!entry?.isIntersecting),
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, []);

	const hasBack = Boolean(back || onBack);

	return (
		<div
			className={cn("n-page", className)}
			data-native-page=""
			data-child={hasBack ? "" : undefined}
			data-task-screen={task ? "" : undefined}
		>
			<span ref={sentinel} className="n-page-sentinel" aria-hidden="true" />
			<header className="n-appbar" data-scrolled={scrolled || undefined}>
				<div className="n-appbar-row">
					{hasBack && <BackButton to={back ?? true} onBack={onBack} />}
					<div className="n-appbar-titles">
						<h1 className="n-appbar-title">{title}</h1>
						{subtitle && <p className="n-appbar-subtitle">{subtitle}</p>}
					</div>
					{(actions || fab) && (
						<div className="n-appbar-actions">
							{actions}
							{fab && <div className="n-appbar-primary">{fab}</div>}
						</div>
					)}
				</div>
				{toolbar && <div className="n-appbar-toolbar">{toolbar}</div>}
			</header>
			{banner}
			<div className="n-page-body">{children}</div>
			{fab && <div className="n-fab-slot">{fab}</div>}
		</div>
	);
}

function BackButton({ to, onBack }: { to: Route | true; onBack?: () => void }) {
	const router = useRouter();
	if (onBack)
		return (
			<button
				type="button"
				className="n-icon-btn n-appbar-back"
				aria-label="Kembali"
				onClick={onBack}
			>
				<ArrowLeft aria-hidden="true" />
			</button>
		);
	if (to === true)
		return (
			<button
				type="button"
				className="n-icon-btn n-appbar-back"
				aria-label="Kembali"
				onClick={() => {
					if (window.history.length > 1) router.back();
					else router.push("/dashboard");
				}}
			>
				<ArrowLeft aria-hidden="true" />
			</button>
		);
	return (
		<Link href={to} className="n-icon-btn n-appbar-back" aria-label="Kembali">
			<ArrowLeft aria-hidden="true" />
		</Link>
	);
}

/** 40px icon action for the app bar; label is required for screen readers. */
export function AppBarAction({
	label,
	icon,
	href,
	onClick,
	pressed,
}: {
	label: string;
	icon: ReactNode;
	href?: Route;
	onClick?: () => void;
	pressed?: boolean;
}) {
	if (href)
		return (
			<Link href={href} className="n-icon-btn" aria-label={label} title={label}>
				{icon}
			</Link>
		);
	return (
		<button
			type="button"
			className="n-icon-btn"
			aria-label={label}
			title={label}
			aria-pressed={pressed}
			onClick={onClick}
		>
			{icon}
		</button>
	);
}

/** Extended FAB: icon + short verb. Use once per screen. */
export function Fab({
	icon,
	label,
	href,
	onClick,
}: {
	icon: ReactNode;
	label: string;
	href?: Route;
	onClick?: () => void;
}) {
	const body = (
		<>
			{icon}
			<span>{label}</span>
		</>
	);
	if (href)
		return (
			<Link href={href} className="n-fab">
				{body}
			</Link>
		);
	return (
		<button type="button" className="n-fab" onClick={onClick}>
			{body}
		</button>
	);
}

/** Thin status strip for offline / stale data. */
export function PageBanner({
	tone = "warning",
	children,
}: {
	tone?: "warning" | "info" | "danger";
	children: ReactNode;
}) {
	return (
		<p role="status" className="n-banner" data-tone={tone}>
			{children}
		</p>
	);
}
