"use client";

import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { ListRow } from "@resora/ui/components/list-row";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Segmented } from "@resora/ui/components/segmented";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { GeserAksi } from "@/components/pola/geser-aksi";

export const TabModul = ({ tab }) => (
	<div className="k-lapis k-lengket min-w-0 p-1.5">
		<Segmented
			ariaLabel={tab.label}
			value={tab.nilai}
			onValueChange={tab.ubah}
			options={tab.pilihan}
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
export function DaftarModul({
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
}) {
	const mencari =
		Boolean(cari?.nilai.trim()) || Boolean(cari?.filter?.activeCount);
	let isi;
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
							cari.ubah("");
							cari.filter?.onReset?.();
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
					const judulKelompok = kelompok?.(item);
					const { ikon, judul, meta, penanda, baru, aksi } = baris(item);

					return (
						<div key={item.id} role="listitem">
							{judulKelompok &&
								judulKelompok !== (i > 0 && kelompok(items[i - 1])) && (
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
