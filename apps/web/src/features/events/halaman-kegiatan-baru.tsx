"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";
import { LayarMuat } from "@/components/layar-pembuka";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { EventWizard } from "@/features/events/public";
import { hasPermission } from "@/lib/rbac";

function BuatKegiatanContent() {
	const { access } = useAccess();
	const params = useSearchParams();
	const canInternal = hasPermission(access, "events.manage_internal");
	// Kegiatan khusus DT milik Kadep Adaptif dan PIC Dorm Team; HCO selalu bercakupan internal.
	const canDt = hasPermission(access, "dt.manage");
	const scope =
		canInternal && !(canDt && params.get("cakupan") === "dt")
			? "internal"
			: "dt";
	return (
		<RouteGuard title="Buat kegiatan" hideBottomNav>
			<EventWizard key={scope} scope={scope} />
		</RouteGuard>
	);
}

export function HalamanKegiatanBaru() {
	return (
		<React.Suspense fallback={<LayarMuat />}>
			<BuatKegiatanContent />
		</React.Suspense>
	);
}
