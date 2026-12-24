"use client";

import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { ListRow } from "@resora/ui/components/list-row";
import type { SearchFilterConfig } from "@resora/ui/components/search-filter-bar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import type { SegmentedOption } from "@resora/ui/components/segmented";
import { Segmented } from "@resora/ui/components/segmented";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import type * as React from "react";
import type { DaftarAksi } from "@/components/pola/geser-aksi";
import { GeserAksi } from "@/components/pola/geser-aksi";

export interface TabDaftar<V extends string> {
	label: string;
	nilai: V;
	ubah: (nilai: V) => void;
	/** Butir yang tidak berlaku cukup ditulis `syarat && {...}`. */
	pilihan: readonly (SegmentedOption<V> | false)[];
}

export interface BarisDaftar {
	ikon?: React.ReactNode;
	judul: React.ReactNode;
	meta?: React.ReactNode;
	penanda?: React.ReactNode;
	baru?: boolean;
	aksi?: DaftarAksi | false | null;
}

/** Bagian useQuery yang dipakai daftar. */
export interface KeadaanQuery {
	isLoading: boolean;
	isError: boolean;
	isFetching: boolean;
	refetch: () => unknown;
}

interface PropsDaftarModul<T, V extends string> {
	label: string;
	tab?: TabDaftar<V> | false | null;
	cari?: {
		label: string;
		contoh?: string;
		nilai: string;
		ubah: (nilai: string) => void;
		filter?: SearchFilterConfig;
	} | null;
	query: KeadaanQuery;
	items: readonly T[];
	baris: (item: T) => BarisDaftar;
	kelompok?: ((item: T) => string | null | undefined | false) | null | false;
	terpilih?: string | null;
	onBuka: (id: string) => void;
	kosong: { title: string; description: string; action?: React.ReactNode };
	art?: string;
	catatan?:
		| {
				teks: React.ReactNode;
				aksi?: string | false | null;
				onClick?: () => void;
		  }
		| false
		| null;
}

export const TabModul = <V extends string>({ tab }: { tab: TabDaftar<V> }) => (
	<div className="k-lapis k-lengket min-w-0 p-1.5">
		<Segmented
			ariaLabel={tab.label}
			value={tab.nilai}
			onValueChange={tab.ubah}
			options={tab.pilihan.filter((p) => p !== false)}
			fullWidth
		/>
	</div>
);

/**
 * Daftar dengan lima keadaan: memuat, kosong, tidak ada hasil, galat, dan luring.
 * baris(item) mengembalikan { ikon, judul, meta, penanda, baru, aksi }. aksi: muncul saat barisnya digeser di HP, lihat GeserAksi.
 * kelompok(item) mengembalikan judul kelompok, misalnya hari. Item harus sudah urut.
 * catatan: { teks, aksi, onClick }, satu baris kecil di atas daftar.
 */
export function DaftarModul<T extends { id: string }, V extends string>({
	label,
	tab,
	cari,
	query,
	items,
	baris,
	kelompok,
	terpilih,
	onBuka,
	kosong,
	art,
	catatan,
}: PropsDaftarModul<T, V>) {
	const mencari =
		Boolean(cari?.nilai.trim()) || Boolean(cari?.filter?.activeCount);
	const kepala = (item?: T) => (kelompok && item ? kelompok(item) : null);
	let isi: React.ReactNode;
	if (query.isLoading)
		isi = (
			<Card padding="none" role="status" aria-label="Memuat daftar">
				<SkeletonRow />
				<SkeletonRow />
				<SkeletonRow />
				<SkeletonRow />
			</Card>
		);
	else if (query.isError)
		isi = (
			<ErrorState
				{...(navigator.onLine
					? {}
					: {
							title: "Kamu lagi offline",
							description:
								"Daftar ini belum sempat tersimpan. Sambungkan internet, lalu coba lagi, ya.",
						})}
				onRetry={() => query.refetch()}
				retrying={query.isFetching}
			/>
		);
	else if (items.length === 0)
		isi = mencari ? (
			<EmptyState
				art={art}
				title="Hmm, nggak ketemu"
				description="Coba kata lain atau hapus pencarian."
				action={
					<Button
						variant="secondary"
						onClick={() => {
							cari?.ubah("");
							cari?.filter?.onReset?.();
						}}
					>
						Hapus pencarian
					</Button>
				}
			/>
		) : (
			<EmptyState art={art} {...kosong} />
		);
	else
		isi = (
			<Card as="div" padding="none" role="list" aria-label={label}>
				{items.map((item, i) => {
					const sebelumnya = items[i - 1];
					const judulKelompok = kepala(item);
					const { ikon, judul, meta, penanda, baru, aksi } = baris(item);

					return (
						// biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain
						<div key={item.id} role="listitem">
							{judulKelompok && judulKelompok !== kepala(sebelumnya) && (
								<p className="k-kelompok rs-text-label">{judulKelompok}</p>
							)}
							<GeserAksi
								items={aksi}
								nama={typeof judul === "string" ? judul : undefined}
							>
								<ListRow
									leading={ikon}
									title={
										<>
											{baru && (
												<span className="sr-only">{"Belum dibaca: "}</span>
											)}
											{judul}
										</>
									}
									meta={meta}
									trailing={
										penanda ??
										(baru && (
											<span className="k-titik-baru" aria-hidden="true" />
										))
									}
									data-baru={baru ? "true" : undefined}
									aria-current={item.id === terpilih ? "true" : undefined}
									onPress={() => onBuka(item.id)}
								/>
							</GeserAksi>
						</div>
					);
				})}
			</Card>
		);
	return (
		<div className="k-daftar">
			{tab && <TabModul tab={tab} />}
			{cari && (
				<SearchFilterBar
					ariaLabel={cari.label}
					placeholder={cari.contoh}
					value={cari.nilai}
					onValueChange={cari.ubah}
					filter={cari.filter}
				/>
			)}
			{catatan && (
				<div className="k-catatan rs-text-meta">
					<p>{catatan.teks}</p>
					{catatan.aksi && (
						<button
							type="button"
							className="rs-text-action"
							onClick={catatan.onClick}
						>
							{catatan.aksi}
						</button>
					)}
				</div>
			)}
			{isi}
		</div>
	);
}
