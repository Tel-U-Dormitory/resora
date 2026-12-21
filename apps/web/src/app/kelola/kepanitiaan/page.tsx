"use client";

import * as React from "react";
import { RouteGuard } from "@/components/route-guard";
import { CommitteeList } from "@/features/committee/public";

export default function KepanitiaanPage() {
	return (
		<RouteGuard title="Kepanitiaan">
			<React.Suspense fallback={null}>
				<CommitteeList />
			</React.Suspense>
		</RouteGuard>
	);
}
