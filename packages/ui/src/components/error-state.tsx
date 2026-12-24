"use client";

import { ArrowClockwise } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { EmptyState } from "@resora/ui/components/empty-state";

export interface ErrorStateProps {
	title?: string;
	description?: string;
	onRetry?: () => void;
	retrying?: boolean;
	className?: string;
}

/**
 * Keadaan galat saat data gagal dimuat. Jangan menampilkan galat sebagai
 * keadaan kosong ("Belum ada data"): pengguna perlu tahu bahwa sistem gagal.
 */
export function ErrorState({
	title = "Datanya belum mau muncul",
	description = "Cek koneksimu, lalu coba lagi. Masih bandel? Colek pengelola sistem.",
	onRetry,
	retrying,
	className,
}: ErrorStateProps) {
	return (
		<EmptyState
			role="alert"
			className={className}
			art="/assets/galih-kikuk.webp"
			title={title}
			description={description}
			action={
				onRetry ? (
					<Button
						type="button"
						variant="secondary"
						leadingIcon={<ArrowClockwise size={18} />}
						loading={retrying}
						loadingLabel="Memuat ulang"
						onClick={onRetry}
					>
						Coba lagi
					</Button>
				) : undefined
			}
		/>
	);
}
