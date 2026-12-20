"use client";

import { Card, CardBody } from "@resora/ui/components/card";
import { RouteGuard } from "./route-guard";

const PLACEHOLDER_ART: Record<string, string> = {
	PNL: "/assets/tile-penilaian.svg",
	PGM: "/assets/tile-spotlight.svg",
};

export function ModulePlaceholder({
	screenId,
	title,
	description,
}: {
	screenId: string;
	title: string;
	description: string;
}) {
	const prefix = screenId.split("-")[0] ?? "";
	const art = PLACEHOLDER_ART[prefix] ?? "/assets/tile-dokumen.svg";

	return (
		<RouteGuard title={title}>
			<div className="flex flex-col gap-5" data-testid={`screen-${screenId}`}>
				<h1 className="rs-text-page-title text-[var(--rs-ink)]">
					{title}
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>
				<Card>
					<CardBody className="items-center py-8 text-center">
						<img
							src={art}
							alt=""
							aria-hidden="true"
							className="h-24 w-auto object-contain"
						/>
						<p className="rs-text-eyebrow text-[var(--rs-ink-subtle)]">
							Segera hadir
						</p>
						<h2 className="rs-text-card-title text-[var(--rs-ink)]">{title}</h2>
						<p className="rs-text-support max-w-md text-[var(--rs-ink-muted)]">
							{description}
						</p>
					</CardBody>
				</Card>
			</div>
		</RouteGuard>
	);
}
