"use client";

import type { Icon } from "@phosphor-icons/react";
import { Check, NotePencil } from "@phosphor-icons/react";
import type { StatusDotProps } from "@resora/ui/components/status-dot";
import type { Keluaran } from "@/lib/tipe-api";

export type Lihat = Keluaran["cleanDorm"]["view"];
export type Kamar = Lihat["kamar"][number];
export type Laporan = NonNullable<Kamar["laporan"]>;
export type Periode = Keluaran["cleanDorm"]["periods"][number];
export type StatusKamar = Laporan["status"] | "BELUM";
type Nada = StatusDotProps["tone"];

export const STATUS: Record<
	StatusKamar,
	{ label: string; tone: Nada; Ikon?: Icon }
> = {
	BELUM: { label: "Belum", tone: "neutral" },
	DRAF: { label: "Draf", tone: "warning", Ikon: NotePencil },
	TERKIRIM: { label: "Terkirim", tone: "success", Ikon: Check },
};

export const PERIODE: Record<Periode["status"], { label: string; tone: Nada }> =
	{
		BUKA: { label: "Sedang dibuka", tone: "success" },
		NANTI: { label: "Belum dibuka", tone: "info" },
		SELESAI: { label: "Selesai", tone: "neutral" },
	};

export const statusKamar = (k: Kamar): StatusKamar =>
	k.laporan?.status ?? "BELUM";

export const NILAI: readonly {
	kunci: "toilet" | "tidur" | "aroma";
	label: string;
	ujung: [string, string];
}[] = [
	{ kunci: "toilet", label: "Toilet", ujung: ["Kotor", "Bersih"] },
	{ kunci: "tidur", label: "Kamar tidur", ujung: ["Berantakan", "Rapi"] },
	{ kunci: "aroma", label: "Aroma", ujung: ["Bau", "Segar"] },
];

export const tanggalPendek = (hari: string) =>
	new Date(`${hari}T00:00:00`).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
	});

/** Lima pilihan besar supaya bisa diketuk sambil berjalan. */
export function IsianNilai({
	label,
	ujung,
	nilai,
	ubah,
	nama,
	error,
}: {
	label: string;
	ujung: [string, string];
	nilai: number;
	ubah: (nilai: number) => void;
	nama: string;
	error?: string;
}) {
	return (
		<fieldset className="k-nilai">
			<legend className="rs-text-label">{label}</legend>
			<div>
				{[1, 2, 3, 4, 5].map((n) => (
					<label key={n}>
						<input
							type="radio"
							name={nama}
							value={n}
							checked={nilai === n}
							aria-label={
								n === 1
									? `1, ${ujung[0]}`
									: n === 5
										? `5, ${ujung[1]}`
										: String(n)
							}
							onChange={() => ubah(n)}
						/>
						<span className="rs-text-item">{n}</span>
					</label>
				))}
			</div>
			<p className="rs-text-meta text-[var(--rs-ink-muted)]" aria-hidden="true">
				<span>{ujung[0]}</span>
				<span>{ujung[1]}</span>
			</p>
			{error && (
				<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
					{error}
				</p>
			)}
		</fieldset>
	);
}

export const NilaiTerbaca = ({
	l,
}: {
	l: Pick<Laporan, "toilet" | "tidur" | "aroma">;
}) => (
	<dl className="k-hitung" data-tiga="">
		{NILAI.map(({ kunci, label }) => (
			<div key={kunci}>
				<dd className="rs-text-section rs-tabular">
					{l[kunci] || "–"}
					<span className="rs-text-meta text-[var(--rs-ink-muted)]">
						{" / 5"}
					</span>
				</dd>
				<dt className="rs-text-meta text-[var(--rs-ink-muted)]">{label}</dt>
			</div>
		))}
	</dl>
);

/** Peta satu gedung; tiap lantai punya hitungan sendiri. */
export function PetaKamar({
	kamar,
	terpilih,
	onBuka,
}: {
	kamar: readonly Kamar[];
	terpilih?: string | null;
	onBuka: (id: string) => void;
}) {
	const lantai = [...new Set(kamar.map((k) => k.lantai))].sort((a, b) => a - b);
	return lantai.map((l) => {
		const isi = kamar.filter((k) => k.lantai === l);
		return (
			<section key={l} className="k-lantai" aria-label={`Lantai ${l}`}>
				<header>
					<h2 className="rs-text-card-title">{`Lantai ${l}`}</h2>
					<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
						{`${isi.filter((k) => statusKamar(k) === "TERKIRIM").length} dari ${isi.length} terkirim`}
					</span>
				</header>
				<div className="k-peta">
					{isi.map((k) => {
						const s = STATUS[statusKamar(k)];
						return (
							<button
								key={k.id}
								type="button"
								data-status={statusKamar(k)}
								aria-label={`Kamar ${k.nomor}, ${s.label.toLowerCase()}`}
								aria-current={k.id === terpilih || undefined}
								onClick={() => onBuka(k.id)}
							>
								<span className="rs-text-item rs-tabular">{k.nomor}</span>
								{s.Ikon && (
									<s.Ikon size={14} weight="bold" aria-hidden="true" />
								)}
							</button>
						);
					})}
				</div>
			</section>
		);
	});
}
