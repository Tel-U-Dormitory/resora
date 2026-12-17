"use client";

import { ArrowRight } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import {
	Card,
	CardBody,
	CardFooter,
	CardHeader,
} from "@resora/ui/components/card";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { getHomeSections, hasPermission } from "@/lib/rbac";

export default function BerandaPage() {
	const router = useRouter();
	const { access } = useAccess();
	const sections = getHomeSections(access);
	const canScan = hasPermission(access, "attendance.scan");

	return (
		<RouteGuard title="Beranda">
			<div className="flex flex-col gap-5">
				<section
					aria-label="Ringkasan sambutan"
					className="flex min-h-60 flex-col justify-between rounded-rs-xl bg-[image:var(--rs-hero)] p-6 text-[var(--rs-on-hero)] shadow-[var(--rs-shadow-2)] md:p-8"
				>
					<div>
						<div className="mb-3 flex items-center gap-2">
							<Badge tone="info">{access.accountBadge}</Badge>
						</div>
						<h1 className="rs-text-title-1">
							Semangat, {access.displayName || "Pengguna"}
							<span className="text-[var(--rs-accent)]" aria-hidden="true">
								.
							</span>
						</h1>
						<p className="rs-text-callout mt-2 max-w-xl opacity-90">
							Seluruh menu, layar, dan aksi di ruang kerja ini disesuaikan dengan
							izin akun kamu dari server.
						</p>
					</div>
					{canScan && (
						<div className="mt-5 flex flex-wrap gap-3">
							<Button
								variant="secondary"
								className="border-transparent bg-[var(--rs-hero-cta-bg)] text-[var(--rs-hero-cta-fg)] hover:bg-[var(--rs-brand-tint)]"
								trailingIcon={<ArrowRight size={16} />}
								onClick={() => router.push("/scan" as Route)}
							>
								Mulai scan
							</Button>
						</div>
					)}
				</section>

				<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
					{sections.map((section, idx) => (
						<Card
							key={section.id}
							wash={
								idx === 0
									? "amber"
									: idx === 1
										? "mint"
										: idx === 2
											? "blue"
											: "brand"
							}
							interactive
							data-testid={`home-section-${section.id}`}
						>
							<CardHeader eyebrow={section.eyebrow} title={section.title} />
							<CardBody>
								<p className="rs-text-callout text-[var(--rs-ink-muted)]">
									{section.description}
								</p>
							</CardBody>
							<CardFooter>
								<Button
									variant="tonal"
									size="sm"
									trailingIcon={<ArrowRight size={14} />}
									onClick={() => router.push(section.href as Route)}
								>
									{section.actionLabel}
								</Button>
							</CardFooter>
						</Card>
					))}
				</div>
			</div>
		</RouteGuard>
	);
}
