"use client";

import { ArrowRight } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import * as React from "react";
import { useAksi } from "@/components/pola/lapor";
import { hariJam, STATUS } from "@/features/activity/bagian";
import type { NilaiPeserta, SalahPeserta } from "@/features/activity/isian";
import { IsianPeserta, periksaPeserta } from "@/features/activity/isian";
import {
	HalamanPublik,
	tandaPerangkat,
	WaktuKegiatan,
} from "@/features/activity/publik";
import { useRouter } from "@/lib/navigasi";
import type { Keluaran } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

type AcaraPublik = NonNullable<Keluaran["guestEvent"]["publicEvent"]>;

/** Judul dan penjelasan saat pendaftaran tidak menerima orang. */
const TUTUP: Partial<
	Record<
		AcaraPublik["status"],
		(k: AcaraPublik) => readonly [judul: string, ket: string]
	>
> = {
	NANTI: (k) => [
		"Sabar, pendaftarannya belum buka",
		`Balik lagi ${hariJam(k.buka)}, ya.`,
	],
	PENUH: () => [
		"Yah, tempatnya sudah penuh",
		"Cek lagi nanti, siapa tahu ada yang batal.",
	],
	BATAL: () => [
		"Kegiatan dibatalkan",
		"Kegiatan ini tidak jadi diadakan. Tiket yang sudah ada tidak berlaku lagi.",
	],
	TUTUP: () => [
		"Yah, pendaftarannya sudah tutup",
		"Masih mau ikut? Coba colek panitianya.",
	],
};

export function HalamanDaftar() {
	const { token } = useParams<{ token: string }>();
	const router = useRouter();
	const [perangkat] = React.useState(tandaPerangkat);
	const query = useQuery({
		...trpc.guestEvent.publicEvent.queryOptions({ token, perangkat }),
		staleTime: 0,
		retry: false,
	});
	const [nilai, setNilai] = React.useState<NilaiPeserta>({
		nama: "",
		email: "",
		nim: "",
		wa: "",
	});
	const [salah, setSalah] = React.useState<SalahPeserta>({});
	const [galat, setGalat] = React.useState<string | null>(null);
	const daftar = useAksi(
		trpc.guestEvent.register,
		[trpc.guestEvent.publicEvent],
		{
			onGalat: (pesan) => {
				const isian = pesan.startsWith("Email")
					? "email"
					: pesan.startsWith("NIM")
						? "nim"
						: null;
				if (isian) setSalah({ [isian]: pesan });
				else setGalat(pesan);
			},
		},
	);
	const k = query.data;
	async function kirim(event: React.FormEvent) {
		event.preventDefault();
		const { rapi, temuan } = periksaPeserta(nilai);
		setSalah(temuan);
		setGalat(null);
		if (Object.keys(temuan).length) return;
		const hasil = await daftar.jalan({ token, perangkat, ...rapi });
		if (!hasil) return;
		router.replace(`/tiket/${hasil.id}`);
	}
	if (query.isLoading || query.isError || !k)
		return (
			<HalamanPublik testId="screen-TMU-02">
				{query.isLoading ? (
					<Card>
						<SkeletonRow />
						<SkeletonRow />
					</Card>
				) : query.isError ? (
					<ErrorState onRetry={() => query.refetch()} />
				) : (
					<EmptyState
						art="/assets/tile-qr.svg"
						title="Pendaftarannya nggak ketemu"
						description="Cek lagi tautannya, atau minta yang baru ke panitia."
					/>
				)}
			</HalamanPublik>
		);
	const tertutup = TUTUP[k.status]?.(k);
	return (
		<HalamanPublik testId="screen-TMU-02">
			{k.status === "BATAL" || !k.tiketku ? null : (
				<Card className="k-rekap-kartu">
					<h2 className="rs-text-card-title">Tenang, kamu sudah terdaftar</h2>
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						Satu perangkat untuk satu pendaftaran. Kalau temanmu tidak bisa
						mendaftar sendiri, minta panitia menambahkannya.
					</p>
					<Button
						variant="primary"
						block
						leadingIcon={<ArrowRight size={18} weight="bold" />}
						onClick={() => router.push(`/tiket/${k.tiketku}`)}
					>
						Buka tiket
					</Button>
				</Card>
			)}
			{k.poster[0] && <img src={k.poster[0].url} alt="" className="k-poster" />}
			<Card className="k-rekap-kartu">
				<span className="rs-text-meta">
					<StatusDot
						{...STATUS[k.status]}
						{...(k.status === "BUKA" && {
							label:
								k.sisa == null
									? "Pendaftaran dibuka"
									: `Tersisa ${k.sisa} tempat`,
						})}
					/>
				</span>
				<h1 className="rs-text-section text-[var(--rs-ink)]">{k.judul}</h1>
				{k.keterangan && (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						{k.keterangan}
					</p>
				)}
				<WaktuKegiatan k={k} />
			</Card>
			{tertutup
				? (!k.tiketku || k.status === "BATAL") && (
						<Card className="k-rekap-kartu">
							<h2 className="rs-text-card-title">{tertutup[0]}</h2>
							<p className="rs-text-support text-[var(--rs-ink-muted)]">
								{tertutup[1]}
							</p>
						</Card>
					)
				: !k.tiketku && (
						<Card>
							<form noValidate onSubmit={kirim} className="flex flex-col gap-4">
								<h2 className="rs-text-card-title">Daftar sekarang</h2>
								{galat && (
									<p
										role="alert"
										className="rs-text-support text-[var(--rs-danger-ink)]"
									>
										{galat}
									</p>
								)}
								<IsianPeserta
									awalan="daftar"
									isiSendiri
									nilai={nilai}
									salah={salah}
									ubah={(kunci, isi) => {
										setNilai((n) => ({ ...n, [kunci]: isi }));
										setSalah((s) => ({ ...s, [kunci]: undefined }));
									}}
								/>
								<p className="rs-text-meta text-[var(--rs-ink-muted)]">
									Datamu dipakai panitia untuk absensi dan evaluasi kegiatan
									ini. Perangkat ini diingat supaya pendaftarannya tidak ganda.
								</p>
								<Button
									type="submit"
									variant="primary"
									block
									loading={daftar.tunggu}
									loadingLabel="Mendaftarkan…"
								>
									Daftar
								</Button>
								<p className="rs-text-meta text-[var(--rs-ink-muted)]">
									{`Pendaftaran ditutup ${hariJam(k.tutup)} WIB.`}
								</p>
							</form>
						</Card>
					)}
		</HalamanPublik>
	);
}
