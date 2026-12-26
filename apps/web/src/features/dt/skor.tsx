"use client";

import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { SelectField, TextField } from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import * as React from "react";
import { masa } from "@/components/pola/data-profil";
import { useAksi } from "@/components/pola/lapor";
import type { Keluaran, Masukan } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

type Skor = Pick<
	Keluaran["dt"]["myScore"],
	"triwulan" | "asas" | "total" | "kegiatan"
>;
type Asas = keyof Skor["asas"];

const ASAS: Record<Asas, string> = {
	ADAPTIF: "Adaptif",
	SOSIAL: "Sosial",
	AKADEMIK: "Akademik",
	SPIRITUAL: "Spiritual",
};
export const DAFTAR_ASAS = Object.entries(ASAS) as [Asas, string][];
const POIN_MAKS = 100;

export const namaTriwulan = (t: NonNullable<Skor["triwulan"]>) =>
	`${t.nomor ? `Triwulan ${t.nomor}` : "Semua triwulan"}, ${masa({ startsOn: t.mulai, endsOn: t.akhir })}`;

/** Total, rincian per asas, lalu kegiatan yang membentuknya. */
export function RincianSkor({
	skor,
	peringkat,
}: {
	skor: Skor;
	/** Hanya untuk pengelola; DT melihat peringkatnya di leaderboard. */
	peringkat?: number | null;
}) {
	if (!skor.triwulan)
		return (
			<p className="rs-text-support text-[var(--rs-ink-muted)]">
				Belum ada masa jabatan SR yang aktif, jadi triwulannya belum bisa
				dihitung.
			</p>
		);
	return (
		<div className="grid min-w-0 grid-cols-1 gap-3" data-testid="dt-skor">
			<p className="rs-text-meta text-[var(--rs-ink-muted)]">
				{namaTriwulan(skor.triwulan)}
			</p>
			<dl className="k-hitung">
				{[
					["Total", skor.total] as const,
					...(peringkat ? [["Peringkat", peringkat] as const] : []),
					...DAFTAR_ASAS.map(
						([asas, label]) => [label, skor.asas[asas]] as const,
					),
				].map(([label, n]) => (
					<div key={label}>
						<dd className="rs-text-section rs-tabular">{n}</dd>
						<dt className="rs-text-meta text-[var(--rs-ink-muted)]">{label}</dt>
					</div>
				))}
			</dl>
			{skor.kegiatan.length ? (
				<Card padding="none">
					{skor.kegiatan.map((k) => (
						<ListRow
							key={k.eventId}
							title={k.judul}
							meta={[
								ASAS[k.asas],
								k.peran === "PANITIA" ? "Panitia" : "Peserta",
								!k.hadir && "Tidak hadir",
							]
								.filter(Boolean)
								.join(" · ")}
							trailing={
								<span className="rs-text-item rs-tabular">
									{k.didapat} poin
								</span>
							}
						/>
					))}
				</Card>
			) : (
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					Belum ada kegiatan berpoin di triwulan ini.
				</p>
			)}
		</div>
	);
}

/** Asas dan poin satu kegiatan; diisi Kadep Adaptif dan PIC Dorm Team. */
export function KartuPoinDt({
	eventId,
	asas: asasLama,
	poin: poinLama,
}: {
	eventId: string;
	asas: Asas | null;
	poin: number | null;
}) {
	const [asas, setAsas] = React.useState<Asas | "">(asasLama ?? "");
	const [poin, setPoin] = React.useState(poinLama ? String(poinLama) : "");
	const [galat, setGalat] = React.useState<string>();
	const simpan = useAksi(trpc.dt.setEventScore, [
		trpc.attendance.detail,
		trpc.dt.scores,
		trpc.dt.leaderboard,
	]);
	const berubah =
		asas !== (asasLama ?? "") ||
		(asas !== "" && poin.trim() !== String(poinLama ?? ""));
	async function kirim(e: React.FormEvent) {
		e.preventDefault();
		let masukan: Masukan["dt"]["setEventScore"] = {
			eventId,
			asas: null,
			poin: null,
		};
		if (asas) {
			const angka = Number(poin);
			if (!Number.isInteger(angka) || angka < 1 || angka > POIN_MAKS) {
				setGalat(`Isi angka bulat 1 sampai ${POIN_MAKS}.`);
				return;
			}
			masukan = { eventId, asas, poin: angka };
		}
		await simpan.jalan(
			masukan,
			asas
				? "Poin Dorm Team disimpan."
				: "Kegiatan ini tidak dihitung di skor Dorm Team.",
		);
	}
	return (
		<Card as="section" aria-label="Poin Dorm Team" data-testid="dt-poin">
			<CardHeader
				title="Poin Dorm Team"
				action={
					asasLama ? (
						<Badge tone="success">{`${ASAS[asasLama]}, ${poinLama} poin`}</Badge>
					) : (
						<Badge tone="neutral">Tidak dihitung</Badge>
					)
				}
			/>
			<CardBody>
				<form className="grid gap-4" onSubmit={kirim} noValidate>
					<div className="grid gap-4 sm:grid-cols-2">
						<SelectField
							id="dt-asas"
							label="Asas"
							value={asas}
							onChange={(e) => {
								setAsas(e.target.value as Asas | "");
								setGalat(undefined);
							}}
							options={[
								{ value: "", label: "Tidak dihitung" },
								...DAFTAR_ASAS.map(([value, label]) => ({ value, label })),
							]}
						/>
						{asas && (
							<TextField
								label="Poin"
								type="number"
								inputMode="numeric"
								min={1}
								max={POIN_MAKS}
								required
								value={poin}
								error={galat}
								helper="Didapat setiap DT yang hadir."
								onChange={(e) => {
									setPoin(e.target.value);
									setGalat(undefined);
								}}
							/>
						)}
					</div>
					<div className="flex justify-end">
						<Button
							type="submit"
							variant="primary"
							disabled={!berubah}
							loading={simpan.tunggu}
						>
							Simpan poin
						</Button>
					</div>
				</form>
			</CardBody>
		</Card>
	);
}
