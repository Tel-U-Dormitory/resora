"use client";

import { cn } from "@resora/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import type * as React from "react";
import { type NamaIkon, NavIcon } from "@/components/nav-icon";
import { useAccess } from "@/components/providers";
import { trpc } from "@/utils/trpc";

export interface ButirData {
	label: string;
	nilai: React.ReactNode;
	catatan?: React.ReactNode;
	ikon: NamaIkon;
}

export function useProfil(enabled = true) {
	const { access } = useAccess();
	return useQuery({
		...trpc.identity.myProfile.queryOptions(),
		enabled: enabled && access.authenticated,
	});
}

const tanggal = (hari: string) =>
	new Date(`${hari}T00:00:00`).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});

export const masa = (
	period: { startsOn: string; endsOn: string } | null | undefined,
) => period && `${tanggal(period.startsOn)} – ${tanggal(period.endsOn)}`;

/** Nama lengkap sebagai judul. Tidak pernah dipotong; makin panjang, hurufnya makin kecil. */
export function JudulNama({ nama }: { nama: string }) {
	const ukuran =
		nama.length > 40
			? "rs-text-title"
			: nama.length > 24
				? "rs-text-section"
				: "rs-text-hero";
	return <h1 className={`k-nama ${ukuran}`}>{nama}</h1>;
}

/** Daftar data: label kecil di atas, nilai di bawah. Baris tanpa nilai tidak ditampilkan. */
export function DaftarData({
	data,
	className,
}: {
	data: readonly ButirData[];
	className?: string;
}) {
	return (
		<dl className={cn("k-data", className)}>
			{data
				.filter((d) => d.nilai)
				.map(({ label, nilai, catatan, ikon }) => (
					<div key={label}>
						<span
							aria-hidden="true"
							className="k-baris-ikon inline-flex size-10 shrink-0 items-center justify-center rounded-rs-md bg-[var(--rs-row-tile-bg)] text-[var(--rs-row-tile-fg)]"
						>
							<NavIcon name={ikon} size={24} />
						</span>
						<div className="min-w-0 flex-1">
							<dt className="rs-text-meta text-[var(--rs-ink-muted)]">
								{label}
							</dt>
							<dd className="rs-text-item text-[var(--rs-ink)]">{nilai}</dd>
							{catatan && (
								<dd className="rs-text-meta text-[var(--rs-ink-muted)]">
									{catatan}
								</dd>
							)}
						</div>
					</div>
				))}
		</dl>
	);
}
