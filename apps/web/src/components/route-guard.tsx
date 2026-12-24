"use client";

import { Card } from "@resora/ui/components/card";
import { Skeleton, SkeletonRow } from "@resora/ui/components/skeleton";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import * as React from "react";
import { ForbiddenView } from "@/components/forbidden-view";
import { useAccess } from "@/components/providers";
import { ResoraShell } from "@/components/resora-shell";
import { useShell } from "@/components/shell-host";
import { Terputus } from "@/components/terputus";
import { useRouter } from "@/lib/navigasi";
import { canAccessRoute } from "@/lib/rbac";
import type { TrailItem } from "./resora-shell";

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
	const { access, isLoading, terputus, refetch } = useAccess();

	React.useEffect(() => {
		if (!isLoading && !terputus && !access.authenticated) {
			router.replace("/masuk" as Route);
		}
	}, [access.authenticated, isLoading, terputus, router]);

	const ready = !isLoading && access.authenticated;
	const allowed = ready && canAccessRoute(access, pathname);
	const hosted = useShell(
		!ready || (immersive && allowed)
			? null
			: {
					title: allowed ? title : "Tidak berhak",
					trail: allowed ? trail : undefined,
					hideBottomNav: allowed ? hideBottomNav : false,
				},
	);

	if (terputus) return <Terputus onRetry={() => refetch()} />;
	if (!ready) {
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

	if (immersive && allowed) return <>{children}</>;

	const content = allowed ? children : <ForbiddenView />;
	// Shell persisten dari ShellHost; fallback lama hanya bila tanpa host.
	if (hosted) return <>{content}</>;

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
