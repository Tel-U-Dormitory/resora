"use client";

import { Lock } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { EmptyState } from "@resora/ui/components/empty-state";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useAccess } from "./providers";

export function ForbiddenView() {
	const router = useRouter();
	const { access } = useAccess();

	return (
		<div
			data-testid="forbidden-view"
			className="mx-auto flex max-w-lg flex-col justify-center py-12"
		>
			<EmptyState
				illustration={<Lock size={44} weight="duotone" />}
				title="Halaman ini belum dapat kamu buka"
				description="Akun kamu tidak memiliki izin untuk membuka halaman ini. Kembali ke Beranda untuk melanjutkan."
				action={
					<Button
						variant="primary"
						onClick={() => router.push(access.homePath as Route)}
					>
						Kembali ke Beranda
					</Button>
				}
			/>
		</div>
	);
}
