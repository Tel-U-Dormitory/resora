"use client";

import { HeroPanel } from "@resora/ui/components/hero-panel";
import { NavIcon } from "@/components/nav-icon";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { useRouter } from "@/lib/navigasi";
import { getServiceHubGroups } from "@/lib/rbac";

export function HalamanLayanan() {
	const router = useRouter();
	const { access } = useAccess();
	const groups = getServiceHubGroups(access);
	return (
		<RouteGuard title="Layanan">
			<div className="k-layanan flex flex-col gap-6 pb-4">
				<div className="k-petak-kepala">
					<HeroPanel
						eyebrow={
							<span className="rs-text-caption normal-case">
								{access.accountBadge}
							</span>
						}
						title="Layanan"
						art="/assets/tile-spotlight.svg"
					/>
				</div>
				{groups.map((group, g) => (
					<section
						key={group.id}
						aria-labelledby={`grup-${group.id}`}
						className="flex flex-col gap-3"
					>
						<h2
							id={`grup-${group.id}`}
							className="rs-text-card-title text-[var(--rs-ink)]"
						>
							{group.title}
						</h2>
						<div className="k-petak k-kaca">
							{group.items.map((item) => (
								<button
									key={item.id}
									type="button"
									onClick={() => router.push(item.href)}
								>
									<span className="k-petak-ikon" data-warna={g % 3}>
										<NavIcon name={item.icon} size={32} terang />
									</span>
									<span className="k-petak-nama rs-text-caption">
										{item.label}
									</span>
								</button>
							))}
						</div>
					</section>
				))}
			</div>
		</RouteGuard>
	);
}
