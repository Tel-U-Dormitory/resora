"use client";

import { Card } from "@resora/ui/components/card";
import { Skeleton, SkeletonRow } from "@resora/ui/components/skeleton";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import { canAccessRoute } from "@/lib/rbac";
import { ForbiddenView } from "./forbidden-view";
import { useAccess } from "./providers";
import { ResoraShell, type TrailItem } from "./resora-shell";

export function RouteGuard({
	title,
	immersive = false,
	hideBottomNav = false,
	trail,
	children,
}: {
	title?: string;
	/** Layar penuh tanpa top bar & navigasi (mis. kamera scan). */
	immersive?: boolean;
	/** Sembunyikan bottom nav HP untuk layar form/tugas Lapis 3. */
	hideBottomNav?: boolean;
	/** Remah setelah layar induk (mis. nama kegiatan › Ajukan izin). */
	trail?: readonly TrailItem[];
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

	if (immersive && allowed) return <>{children}</>;

	return (
		<ResoraShell
			title={allowed ? title : "Tidak berhak"}
			trail={allowed ? trail : undefined}
			hideBottomNav={allowed ? hideBottomNav : false}
		>
			{allowed ? children : <ForbiddenView />}
		</ResoraShell>
	);
}
