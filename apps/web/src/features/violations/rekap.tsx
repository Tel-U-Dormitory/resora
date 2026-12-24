"use client";

import type { ViolationType } from "@resora/api/modules/violations/violations.contracts";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { Segmented } from "@resora/ui/components/segmented";
import * as React from "react";
import type { Laporan } from "@/features/violations/jenis";
import { PILIHAN_JENIS } from "@/features/violations/jenis";
import { geserHari, tanggalWib } from "@/lib/tanggal";

const RENTANG = [
	{ value: "7", label: "7 hari" },
	{ value: "28", label: "4 pekan" },
	{ value: "56", label: "8 pekan" },
];

const pendek = (hari: string) =>
	new Date(`${hari}T00:00:00`).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
	});

/** Satu ukuran, satu warna; angkanya selalu tertulis. Baris membuka daftar yang tersaring. */
function Batang<K extends string>({
	judul,
	data,
	onPilih,
}: {
	judul: string;
	data: readonly { kunci: K; label: string; n: number }[];
	onPilih: (kunci: K) => void;
}) {
	const puncak = Math.max(1, ...data.map((d) => d.n));
	return (
		<Card as="section" className="k-rekap-kartu">
			<h2 className="rs-text-card-title">{judul}</h2>
			<ul className="k-batang">
				{data.map((d) => (
					<li key={d.kunci}>
						<button
							type="button"
							disabled={d.n === 0}
							aria-label={`${d.label}: ${d.n} laporan. Lihat daftarnya`}
							onClick={() => onPilih(d.kunci)}
						>
							<span className="rs-text-support">{d.label}</span>
							<span className="k-batang-rel" aria-hidden="true">
								{d.n > 0 && (
									<span style={{ width: `${(d.n / puncak) * 100}%` }} />
								)}
							</span>
							<span className="rs-text-item rs-tabular">{d.n}</span>
						</button>
					</li>
				))}
			</ul>
		</Card>
	);
}

function Tren({
	data,
}: {
	data: readonly { label: string; rinci: string; n: number }[];
}) {
	const puncak = Math.max(1, ...data.map((d) => d.n));
	return (
		<Card as="section" className="k-rekap-kartu k-rekap-lebar">
			<h2 className="rs-text-card-title">
				{data.length === 7 ? "Laporan per hari" : "Laporan per pekan"}
			</h2>
			<ol className="k-tren">
				{data.map((d) => (
					<li key={d.label} title={`${d.rinci}: ${d.n} laporan`}>
						<span className="rs-text-meta rs-tabular">{d.n}</span>
						<span
							className="k-tren-batang"
							aria-hidden="true"
							style={{ height: `${(d.n / puncak) * 100}%` }}
						/>
						<span className="rs-text-meta text-[var(--rs-ink-muted)]">
							{d.label}
						</span>
					</li>
				))}
			</ol>
		</Card>
	);
}

export function Rekap({
	items,
	onSaring,
}: {
	items: readonly Laporan[];
	onSaring: (saring: { jenis?: ViolationType; gedung?: string }) => void;
}) {
	const [rentang, setRentang] = React.useState("28");
	const kini = tanggalWib();
	const hari = Number(rentang);
	const masuk = items.filter((p) => p.tanggal > geserHari(kini, -hari));
	const jumlah = (cocok: (laporan: Laporan) => boolean) =>
		masuk.filter(cocok).length;
	const perNim = Object.values(
		masuk.reduce<Record<string, number>>(
			(p, x) => ({ ...p, [x.nim]: (p[x.nim] ?? 0) + 1 }),
			{},
		),
	);
	const gedung = [...new Set(items.map((p) => p.gedung))]
		.map((kode) => ({
			kunci: kode,
			label: `Gedung ${kode}`,
			n: jumlah((p) => p.gedung === kode),
		}))
		.filter((g) => g.n > 0)
		.sort(
			(a, b) =>
				b.n - a.n || a.label.localeCompare(b.label, "id", { numeric: true }),
		);
	const lebar = hari === 7 ? 1 : 7;
	const tren = Array.from({ length: hari / lebar }, (_, i) => {
		const akhir = geserHari(kini, -i * lebar);
		const awal = geserHari(akhir, -lebar + 1);
		return {
			label: pendek(awal),
			rinci: lebar === 1 ? pendek(awal) : `${pendek(awal)} – ${pendek(akhir)}`,
			n: jumlah((p) => p.tanggal >= awal && p.tanggal <= akhir),
		};
	}).reverse();
	return (
		<div className="k-rekap">
			<div className="k-rekap-lebar min-w-0">
				<Segmented
					ariaLabel="Rentang waktu"
					value={rentang}
					onValueChange={setRentang}
					options={RENTANG}
				/>
			</div>
			{masuk.length === 0 ? (
				<div className="k-rekap-lebar">
					<EmptyState
						art="/assets/tile-rekap.svg"
						title="Tidak ada laporan"
						description="Belum ada pelanggaran pada rentang ini."
					/>
				</div>
			) : (
				<>
					<dl className="k-rekap-angka k-rekap-lebar">
						{[
							["Laporan", masuk.length],
							["Mahasiswa", perNim.length],
							["Lebih dari sekali", perNim.filter((n) => n > 1).length],
						].map(([label, n]) => (
							<Card key={label}>
								<dt className="rs-text-meta text-[var(--rs-ink-muted)]">
									{label}
								</dt>
								<dd className="rs-text-metric rs-tabular">{n}</dd>
							</Card>
						))}
					</dl>
					<Batang
						judul="Per jenis"
						data={PILIHAN_JENIS.map((j) => ({
							kunci: j.value,
							label: j.label,
							n: jumlah((p) => p.jenis === j.value),
						}))}
						onPilih={(jenis) => onSaring({ jenis })}
					/>
					<Batang
						judul="Per gedung"
						data={gedung}
						onPilih={(g) => onSaring({ gedung: g })}
					/>
					<Tren data={tren} />
				</>
			)}
		</div>
	);
}
