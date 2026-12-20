"use client";

import { useParams } from "next/navigation";
import * as React from "react";
import { RouteGuard } from "@/components/route-guard";
import { CommitteeDetail } from "@/features/committee/public";

export default function KepanitiaanDetailPage() {
	const params = useParams<{ id: string }>();
	const [committeeName, setCommitteeName] =
		React.useState("Detail kepanitiaan");
	return (
		<RouteGuard title={committeeName} trail={[{ label: committeeName }]}>
			<CommitteeDetail
				committeeId={params?.id ?? ""}
				onLoadedName={setCommitteeName}
			/>
		</RouteGuard>
	);
}
