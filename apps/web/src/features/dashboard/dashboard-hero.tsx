import type { ReactNode } from "react";

export type DashboardHeroStat = { label: string; value: string };

export function DashboardHero({
	name,
	subtitle,
	badge,
	stats,
	children,
}: {
	name: string;
	subtitle: string;
	badge: string;
	stats: DashboardHeroStat[];
	children?: ReactNode;
}) {
	return (
		<section
			className="resora-dash-hero"
			aria-labelledby="dashboard-hero-title"
		>
			<div className="resora-dash-hero-copy">
				<span className="resora-dash-hero-badge">{badge}</span>
				<h1 id="dashboard-hero-title" className="resora-dash-hero-title">
					Halo, {name}
				</h1>
				<p className="resora-dash-hero-subtitle">{subtitle}</p>
				{stats.length > 0 && (
					<dl className="resora-dash-hero-stats">
						{stats.map((stat) => (
							<div key={stat.label} className="resora-dash-hero-stat">
								<dd>{stat.value}</dd>
								<dt>{stat.label}</dt>
							</div>
						))}
					</dl>
				)}
				{children}
			</div>
			<HeroIllustration />
		</section>
	);
}

// Abstract dormitory + QR motif drawn from RESORA's own world (no external assets).
function HeroIllustration() {
	return (
		<svg
			className="resora-dash-hero-art"
			viewBox="0 0 220 180"
			aria-hidden="true"
			focusable="false"
		>
			<circle cx="150" cy="96" r="78" fill="#ffffff" opacity="0.16" />
			<circle cx="150" cy="96" r="54" fill="#ffffff" opacity="0.14" />
			<rect x="92" y="56" width="92" height="124" rx="10" fill="#ffffff" />
			<rect x="92" y="56" width="92" height="18" rx="9" fill="#333333" />
			{[0, 1, 2].map((row) =>
				[0, 1, 2].map((col) => (
					<rect
						key={`${row}-${col}`}
						x={104 + col * 26}
						y={86 + row * 24}
						width="16"
						height="14"
						rx="3"
						fill={(row + col) % 3 === 0 ? "#fff46e" : "#f1ecff"}
					/>
				)),
			)}
			<rect x="126" y="156" width="24" height="24" rx="4" fill="#a58bff" />
			<g transform="translate(30 92) rotate(-8)">
				<rect width="56" height="56" rx="10" fill="#333333" />
				<rect x="8" y="8" width="16" height="16" rx="3" fill="#ffffff" />
				<rect x="32" y="8" width="16" height="16" rx="3" fill="#ffffff" />
				<rect x="8" y="32" width="16" height="16" rx="3" fill="#ffffff" />
				<rect x="34" y="34" width="6" height="6" fill="#fff46e" />
				<rect x="42" y="42" width="6" height="6" fill="#fff46e" />
				<rect x="34" y="42" width="6" height="6" fill="#ffffff" />
			</g>
			<path
				d="M196 30 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z"
				fill="#fff46e"
			/>
			<path d="M58 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" fill="#ffffff" />
		</svg>
	);
}
