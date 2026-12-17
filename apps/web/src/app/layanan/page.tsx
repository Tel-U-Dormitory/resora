"use client";

import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { ListRow } from "@resora/ui/components/list-row";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { NavIcon } from "@/components/nav-icon";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { getServiceHubGroups } from "@/lib/rbac";

export default function LayananPage() {
	const router = useRouter();
	const { access } = useAccess();
	const groups = getServiceHubGroups(access);

	return (
		<RouteGuard title="Layanan">
			<div className="flex flex-col gap-5">
				<h1 className="rs-text-display text-[var(--rs-ink)]">
					Layanan
					<span className="text-[var(--rs-accent)]" aria-hidden="true">
						.
					</span>
				</h1>

				<div className="grid gap-4 md:grid-cols-2">
					{groups.map((group) => (
						<Card key={group.id}>
							<CardHeader eyebrow={group.title} />
							<CardBody className="gap-0">
								{group.items.map((item) => (
									<ListRow
										key={item.id}
										leading={<NavIcon name={item.icon} size={20} />}
										title={item.label}
										showChevron
										onPress={() => router.push(item.href as Route)}
									/>
								))}
							</CardBody>
						</Card>
					))}
				</div>
			</div>
		</RouteGuard>
	);
}
