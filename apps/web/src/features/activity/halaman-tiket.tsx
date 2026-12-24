"use client";

import {
	CheckCircle,
	Copy,
	DownloadSimple,
	XCircle,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import * as React from "react";
import { useAksi } from "@/components/pola/lapor";
import { GambarQr, jam, salin, tautan } from "@/features/activity/bagian";
import { HalamanPublik, WaktuKegiatan } from "@/features/activity/publik";
import { unduhQr } from "@/features/profile/public";
import { useRouter } from "@/lib/navigasi";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

export function HalamanTiket() {
	const { id } = useParams<{ id: string }>();
	const router = useRouter();
	const query = useQuery({
		...trpc.guestEvent.ticket.queryOptions({ id }),
		staleTime: 0,
		retry: false,
	});
	const [yakin, setYakin] = React.useState(false);
	const batal = useAksi(trpc.guestEvent.cancelTicket, [
		trpc.guestEvent.ticket,
		trpc.guestEvent.publicEvent,
	]);
	const t = query.data;
	const mati = t?.batal || t?.acaraBatal;
	if (query.isLoading || query.isError || !t)
		return (
			<HalamanPublik testId="screen-TMU-03">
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
						title="Tiketnya nggak ketemu"
						description="Cek lagi tautannya, atau colek panitianya."
					/>
				)}
			</HalamanPublik>
		);
	const url = tautan(`/tiket/${id}`);
	return (
		<HalamanPublik testId="screen-TMU-03">
			<Card as="article" className="k-tiket">
				<div className="k-cap" data-aktif={!mati}>
					{React.createElement(mati ? XCircle : CheckCircle, {
						size: 22,
						weight: "fill",
						"aria-hidden": "true",
					})}
					{t.acaraBatal
						? "Kegiatan dibatalkan"
						: t.batal
							? "Dibatalkan"
							: t.hadir
								? `Hadir ${jam(t.hadir)}`
								: "Terdaftar"}
				</div>
				<div>
					<h1 className="rs-text-section text-[var(--rs-ink)]">{t.judul}</h1>
					<p className="rs-text-support text-[var(--rs-ink-muted)]">{t.nama}</p>
				</div>
				{!mati && (
					<div className="k-tiket-qr">
						<GambarQr isi={url} label={`QR tiket ${t.nama}`} />
						{/** biome-ignore lint/a11y/useAriaPropsSupportedByRole: kode dieja per huruf untuk pembaca layar */}
						<p
							className="k-tiket-kode rs-tabular"
							aria-label={`Kode tiket ${t.kode.split("").join(" ")}`}
						>
							{t.kode}
						</p>
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">
							Tunjukkan QR atau sebutkan kodenya ke panitia.
						</p>
					</div>
				)}
				<WaktuKegiatan k={t} />
			</Card>
			{t.acaraBatal ? null : t.batal ? (
				<Button
					variant="primary"
					block
					onClick={() => router.push(`/daftar/${t.token}`)}
				>
					Daftar lagi
				</Button>
			) : (
				<>
					<div className="k-dua-tombol">
						<Button
							variant="primary"
							leadingIcon={<DownloadSimple size={18} weight="bold" />}
							onClick={() =>
								unduhQr(url, {
									name: t.nama,
									role: t.kode,
									building: t.judul,
								}).catch(() =>
									notify.error("Gambarnya belum tersimpan. Coba lagi, ya."),
								)
							}
						>
							Simpan QR
						</Button>
						<Button
							variant="secondary"
							leadingIcon={<Copy size={18} weight="bold" />}
							onClick={() => salin(url, "Tautan tiket disalin.")}
						>
							Salin tautan
						</Button>
					</div>
					{t.bolehBatal && (
						<Button variant="ghost" block onClick={() => setYakin(true)}>
							Batalkan pendaftaran
						</Button>
					)}
				</>
			)}
			<Dialog
				open={yakin}
				onOpenChange={setYakin}
				title="Batalkan pendaftaran?"
				description="Tiket ini tidak berlaku lagi dan tempatmu diberikan ke orang lain."
				cancelLabel="Tidak jadi"
				confirmLabel="Batalkan"
				confirmTone="danger"
				confirmLoading={batal.tunggu}
				onConfirm={async () => {
					await batal.jalan({ id }, "Pendaftaran dibatalkan.");
					setYakin(false);
				}}
			/>
		</HalamanPublik>
	);
}
