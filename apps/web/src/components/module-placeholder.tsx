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
				<h1 className="rs-text-display text-[var(--rs-ink)]">
					{title}
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>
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
