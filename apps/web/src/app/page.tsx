"use client";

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
	// Selama menunggu, yang terlihat adalah `LayarPembuka` dari layout akar.
	return null;
}
