"use client";

import { RouteGuard } from "@/components/route-guard";
import { CommitteeList } from "@/features/committee/public";

export default function KepanitiaanPage() {
	return (
		<RouteGuard title="Kepanitiaan">
			<CommitteeList />
		</RouteGuard>
	);
}
