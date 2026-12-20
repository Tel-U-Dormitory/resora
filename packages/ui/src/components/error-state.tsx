"use client";

import { ArrowClockwise, WarningCircle } from "@phosphor-icons/react";
import { Button } from "./button";
import { EmptyState } from "./empty-state";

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
	title = "Data gagal dimuat",
	description = "Periksa koneksi lalu coba lagi. Bila tetap gagal, hubungi pengelola sistem.",
	onRetry,
	retrying,
	className,
}: ErrorStateProps) {
	return (
		<EmptyState
			role="alert"
			className={className}
			illustration={<WarningCircle size={40} />}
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
