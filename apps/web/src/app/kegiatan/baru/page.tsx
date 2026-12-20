"use client";

import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { EventWizard } from "@/features/events/public";
import { hasPermission } from "@/lib/rbac";

function BuatKegiatanContent() {
	const { access } = useAccess();
	const params = useSearchParams();
	const canInternal = hasPermission(access, "events.manage_internal");
	// ADAPTIF (hanya dt.manage) selalu bercakupan DT; HCO boleh memilih lewat ?cakupan=dt.
	const scope =
		canInternal && params.get("cakupan") !== "dt" ? "internal" : "dt";
	return (
		<RouteGuard title="Buat kegiatan" hideBottomNav>
			<EventWizard key={scope} scope={scope} />
		</RouteGuard>
	);
}

export default function BuatKegiatanPage() {
	return (
		<React.Suspense fallback={<SkeletonRow />}>
			<BuatKegiatanContent />
		</React.Suspense>
	);
}
