"use client";

import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { RouteGuard } from "./route-guard";

export function ModulePlaceholder({
	screenId,
	title,
	description,
}: {
	screenId: string;
	title: string;
	description: string;
}) {
	return (
		<RouteGuard title={title}>
			<div className="flex flex-col gap-5" data-testid={`screen-${screenId}`}>
				<h2 className="rs-text-display text-[var(--rs-ink)]">
					{title}
					<span className="text-[var(--rs-accent)]" aria-hidden="true">
						.
					</span>
				</h2>
				<Card>
					<CardHeader eyebrow={screenId} title={title} />
					<CardBody>
						<p className="rs-text-callout text-[var(--rs-ink-muted)]">
							{description}
						</p>
					</CardBody>
				</Card>
			</div>
		</RouteGuard>
	);
}
