"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Grip, House, Inbox, QrCode, UserRound } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	getAppItems,
	getPrimaryDestination,
	getUpcomingAppItems,
	type SidebarNavIcon,
} from "@/config/navigation";
import { markNavigation, useNavLocation } from "./nav-intent";
import { navigationIcons } from "./navigation-icons";

type Capabilities = Parameters<typeof getAppItems>[0];

export const appTone: Record<SidebarNavIcon, string> = {
	dashboard: "primary",
	inbox: "info",
	profile: "accent",
	scan: "primary",
	events: "primary",
	history: "info",
	peerReview: "warning",
	violations: "danger",
	cleanliness: "success",
	registration: "indigo",
	dailyLog: "orange",
	aspiration: "accent",
	dt: "emerald",
	points: "accent",
	manage: "orange",
	committees: "emerald",
	cms: "indigo",
	accounts: "info",
	periods: "warning",
	facilities: "info",
	achievements: "warning",
	projects: "accent",
	mabaSurvey: "warning",
};

/**
 * Mobile bottom navigation (Design System 2.0 §3): a floating pill with the
 * four PM-approved destinations and a separate round Scan QR action. Apps
 * opens a bottom sheet launcher; system Back closes the sheet first.
 */
export function AppNavigation(capabilities: Capabilities) {
	const { isSr, isDt = false, isDitmawa = false } = capabilities;
	const { pathname } = useNavLocation();
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const trigger = useRef<HTMLButtonElement>(null);
	const pushed = useRef(false);

	const items = getAppItems(capabilities);
	const upcoming = getUpcomingAppItems(capabilities);
	const destinations = [
		{ label: "Beranda", href: "/dashboard" as Route, icon: House },
		...(isDitmawa
			? []
			: [
					isDt
						? {
								label: "Portal DT",
								href: "/dt" as Route,
								icon: navigationIcons.dt,
							}
						: { label: "Inbox", href: "/broadcasts" as Route, icon: Inbox },
				]),
		{ label: "Profil", href: "/profile" as Route, icon: UserRound },
	];
	const primary =
		isDt && (pathname === "/dt" || pathname.startsWith("/dt/"))
			? ("/dt" as Route)
			: getPrimaryDestination(pathname);
	const appsCurrent = !primary && pathname !== "/scan";

	// Back closes the launcher before leaving the screen.
	useEffect(() => {
		const onPop = () => {
			if (pushed.current) {
				pushed.current = false;
				setOpen(false);
			}
		};
		window.addEventListener("popstate", onPop);
		return () => window.removeEventListener("popstate", onPop);
	}, []);

	const show = () => {
		window.history.pushState({ ...window.history.state, resoraApps: true }, "");
		pushed.current = true;
		setOpen(true);
	};
	const hide = useCallback(() => {
		setOpen(false);
		if (pushed.current) {
			pushed.current = false;
			window.history.back();
		}
	}, []);
	const go = (href: Route) => {
		markNavigation(href);
		setOpen(false);
		if (pushed.current) {
			pushed.current = false;
			// Replace the launcher entry so Back returns to the previous screen.
			router.replace(href);
		} else router.push(href);
	};

	return (
		<>
			<div className="n-dock">
				<nav className="n-nav" aria-label="Navigasi utama">
					{destinations.map(({ label, href, icon: Icon }) => {
						const current = !open && primary === href;
						return (
							<Link
								key={href}
								href={href}
								onNavigate={() => markNavigation(href)}
								className="n-nav-item"
								aria-current={current ? "page" : undefined}
							>
								<span className="n-nav-icon">
									<Icon aria-hidden="true" />
								</span>
								<span className="n-nav-label">{label}</span>
							</Link>
						);
					})}
					{items.length > 0 && (
						<button
							ref={trigger}
							type="button"
							className="n-nav-item"
							aria-haspopup="dialog"
							aria-expanded={open}
							data-current={open || appsCurrent || undefined}
							onClick={() => (open ? hide() : show())}
						>
							<span className="n-nav-icon">
								<Grip aria-hidden="true" />
							</span>
							<span className="n-nav-label">Apps</span>
						</button>
					)}
				</nav>
				{(isSr || isDt) && (
					<Link
						href="/scan"
						onNavigate={() => markNavigation("/scan")}
						className="n-nav-scan"
						aria-label="Scan QR"
					>
						<QrCode aria-hidden="true" />
					</Link>
				)}
			</div>

			<BottomSheet
				open={open}
				onOpenChange={(next) => {
					if (!next) hide();
				}}
				title="Apps"
			>
				<div className="n-apps">
					<ul className="n-apps-grid">
						{items.map(({ title, href, icon }) => {
							const Icon = navigationIcons[icon];
							return (
								<li key={href}>
									<Link
										href={href as Route}
										className="n-app"
										aria-current={
											pathname === href.split("?")[0] ? "page" : undefined
										}
										onClick={(event) => {
											if (
												event.metaKey ||
												event.ctrlKey ||
												event.shiftKey ||
												event.altKey
											)
												return;
											event.preventDefault();
											go(href as Route);
										}}
									>
										<span className="n-app-icon" data-tone={appTone[icon]}>
											<Icon aria-hidden="true" />
										</span>
										<span className="n-app-label">{title}</span>
									</Link>
								</li>
							);
						})}
					</ul>
					{upcoming.length > 0 && (
						<>
							<h3 className="n-apps-heading">Segera hadir</h3>
							<ul className="n-apps-grid">
								{upcoming.map(({ title, href, icon }) => {
									const Icon = navigationIcons[icon];
									return (
										<li key={href}>
											<div className="n-app" aria-disabled="true">
												<span className="n-app-icon">
													<Icon aria-hidden="true" />
												</span>
												<span className="n-app-label">{title}</span>
											</div>
										</li>
									);
								})}
							</ul>
						</>
					)}
				</div>
			</BottomSheet>
		</>
	);
}
