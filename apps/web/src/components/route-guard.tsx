"use client";

import { Card } from "@resora/ui/components/card";
import { Skeleton, SkeletonRow } from "@resora/ui/components/skeleton";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { canAccessRoute } from "@/lib/rbac";
import { ForbiddenView } from "./forbidden-view";
import { useAccess } from "./providers";
import { ResoraShell } from "./resora-shell";

export function RouteGuard({
	title,
	children,
}: {
	title?: string;
	children: React.ReactNode;
}) {
	const router = useRouter();
	const pathname = usePathname();
	const { access, isLoading } = useAccess();

	React.useEffect(() => {
		if (!isLoading && !access.authenticated) {
			router.replace("/masuk" as Route);
		}
	}, [access.authenticated, isLoading, router]);

	if (isLoading || !access.authenticated) {
		return (
			<main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-4 px-4 py-8">
				<Skeleton shape="line" className="h-8 w-40" />
				<Card padding="none" className="p-2">
					<SkeletonRow />
					<SkeletonRow />
				</Card>
			</main>
		);
	}

	const allowed = canAccessRoute(access, pathname);

	return (
		<ResoraShell title={allowed ? title : "Tidak berhak"}>
			{allowed ? children : <ForbiddenView />}
		</ResoraShell>
	);
}
