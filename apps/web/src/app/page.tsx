"use client";

import { Card } from "@resora/ui/components/card";
import { Skeleton, SkeletonRow } from "@resora/ui/components/skeleton";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";

export default function HomePage() {
	const router = useRouter();
	const { access, isLoading } = useAccess();

	React.useEffect(() => {
		if (isLoading) return;
		router.replace(
			(access.authenticated ? access.homePath : "/masuk") as Route,
		);
	}, [access.authenticated, access.homePath, isLoading, router]);

	return (
		<main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4">
			<Skeleton shape="line" className="h-8 w-36" />
			<Card padding="none" className="p-2">
				<SkeletonRow />
			</Card>
		</main>
	);
}
