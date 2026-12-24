"use client";

import { Button } from "@resora/ui/components/button";
import { EmptyState } from "@resora/ui/components/empty-state";
import { useAccess } from "@/components/providers";
import { useRouter } from "@/lib/navigasi";

export function ForbiddenView() {
	const router = useRouter();
	const { access } = useAccess();
	return (
		<div
			data-testid="forbidden-view"
			className="mx-auto flex max-w-lg flex-col justify-center py-12"
		>
			<EmptyState
				art="/assets/galih-stop.webp"
				title="Ups, area terbatas"
				description="Akunmu belum punya akses ke halaman ini. Balik ke Beranda, yuk."
				action={
					<Button
						variant="primary"
						onClick={() => router.push(access.homePath)}
					>
						Kembali ke Beranda
					</Button>
				}
			/>
		</div>
	);
}
