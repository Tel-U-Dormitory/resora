"use client";

import { Check, NotePencil } from "@phosphor-icons/react";

export const STATUS = {
	BELUM: { label: "Belum", tone: "neutral" },
	DRAF: { label: "Draf", tone: "warning", Ikon: NotePencil },
	TERKIRIM: { label: "Terkirim", tone: "success", Ikon: Check },
};

export const PERIODE = {
	BUKA: { label: "Sedang dibuka", tone: "success" },
	NANTI: { label: "Belum dibuka", tone: "info" },
	SELESAI: { label: "Selesai", tone: "neutral" },
};

export const statusKamar = (k) => k.laporan?.status ?? "BELUM";

export const NILAI = [
	{ kunci: "toilet", label: "Toilet", ujung: ["Kotor", "Bersih"] },
	{ kunci: "tidur", label: "Kamar tidur", ujung: ["Berantakan", "Rapi"] },
	{ kunci: "aroma", label: "Aroma", ujung: ["Bau", "Segar"] },
];

export const tanggalPendek = (hari) =>
	new Date(`${hari}T00:00:00`).toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
	});

/** Lima pilihan besar supaya bisa diketuk sambil berjalan. */
export function IsianNilai({ label, ujung, nilai, ubah, nama, error }) {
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

export const NilaiTerbaca = ({ l }) => (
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
export function PetaKamar({ kamar, terpilih, onBuka }) {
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
