"use client";

import { Card } from "@resora/ui/components/card";
import { Skeleton, SkeletonRow } from "@resora/ui/components/skeleton";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { Terputus } from "@/components/terputus";
import { useRouter } from "@/lib/navigasi";

export default function HomePage() {
	const router = useRouter();
	const { access, isLoading, terputus, refetch } = useAccess();

	React.useEffect(() => {
		if (isLoading || terputus) return;
		router.replace(access.authenticated ? access.homePath : "/masuk");
	}, [access.authenticated, access.homePath, isLoading, terputus, router]);

	if (terputus) return <Terputus onRetry={() => refetch()} />;
	return (
		<main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4">
			<Skeleton shape="line" className="h-8 w-36" />
			<Card padding="none" className="p-2">
				<SkeletonRow />
			</Card>
		</main>
	);
}
