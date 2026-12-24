"use client";

import {
	CheckCircle,
	ClockCounterClockwise,
	PencilSimple,
	Plus,
} from "@phosphor-icons/react";
import type { BroadcastChannel } from "@resora/api/modules/broadcast/broadcast.contracts";
import { Avatar } from "@resora/ui/components/avatar";
import { Button } from "@resora/ui/components/button";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { Skeleton } from "@resora/ui/components/skeleton";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { formatRelativeTime } from "@/components/announcements-sheet";
import { DaftarModul } from "@/components/pola/daftar-modul";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import { IsiModul } from "@/components/pola/isi-modul";
import {
	sisaWaktu,
	TautanKabar,
	TeksBertaut,
	waktuPenuh,
} from "@/components/pola/kabar-teks";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import { useAccess } from "@/components/providers";
import { FormulirKabar } from "@/features/broadcast/formulir";
import type { KabarTerbit } from "@/features/broadcast/kanal";
import { KANAL } from "@/features/broadcast/kanal";
import { adminErrorMessage } from "@/lib/admin-errors";
import { useRouter } from "@/lib/navigasi";
import { notify } from "@/lib/notify";
import { hasPermission } from "@/lib/rbac";
import { useTandaBaca } from "@/lib/tanda-baca";
import { trpc } from "@/utils/trpc";

const pilihDaftar = (jenis: BroadcastChannel, view: "ACTIVE" | "HISTORY") => ({
	...trpc.broadcast.list.queryOptions({ jenis, view, limit: 100, offset: 0 }),
	retry: false,
});

export function Kabar({ jenis }: { jenis: BroadcastChannel }) {
	const kanal = KANAL[jenis];
	const router = useRouter();
	const cariAlamat = useSearchParams();
	const queryClient = useQueryClient();
	const { access } = useAccess();
	const bolehKelola = hasPermission(access, kanal.kelola);
	const pilihan = usePilihan(kanal.dasar);
	const tanda = useTandaBaca(access.session?.userId);
	const panel = React.useRef<HTMLDivElement>(null);
	const [tab, setTab] = React.useState<"ACTIVE" | "HISTORY">("ACTIVE");
	const [kata, setKata] = React.useState("");
	const [formulir, setFormulir] = React.useState<{
		buka: boolean;
		lama: KabarTerbit | null;
	}>({ buka: false, lama: null });
	const [arsipkan, setArsipkan] = React.useState<KabarTerbit | null>(null);
	const aktif = useQuery(pilihDaftar(jenis, "ACTIVE"));
	const riwayat = useQuery(pilihDaftar(jenis, "HISTORY"));
	const arsip = useMutation(trpc.broadcast.archive.mutationOptions());

	const itemAktif = aktif.data?.items ?? [];
	const itemRiwayat = riwayat.data?.items ?? [];
	const terpilih =
		[...itemAktif, ...itemRiwayat].find((p) => p.id === pilihan.id) ?? null;
	const belumDibaca = itemAktif.filter((p) => !tanda.dibaca.has(p.id));
	const cocok = (tab === "ACTIVE" ? itemAktif : itemRiwayat).filter((p) =>
		`${p.title} ${p.content} ${p.creatorName} ${p.creatorRole}`
			.toLowerCase()
			.includes(kata.trim().toLowerCase()),
	);

	// Membuka berarti membaca.
	React.useEffect(() => {
		if (terpilih?.status === "ACTIVE" && !tanda.dibaca.has(terpilih.id))
			tanda.tandai([terpilih.id]);
	}, [terpilih?.id]);
	// Tautan langsung ke pengumuman lama membuka tab Riwayat.
	React.useEffect(() => {
		if (terpilih?.status === "HISTORY") setTab("HISTORY");
	}, [terpilih?.id]);
	const aksiAlamat = cariAlamat.get("aksi");
	React.useEffect(() => {
		if (!aksiAlamat) return;
		router.replace(kanal.dasar);
		if (aksiAlamat === "baru" && bolehKelola)
			setFormulir({ buka: true, lama: null });
	}, [aksiAlamat]);

	const buat = () => setFormulir({ buka: true, lama: null });
	async function jalankanArsip() {
		if (!arsipkan) return;
		try {
			await arsip.mutateAsync({ id: arsipkan.id });
			await queryClient.invalidateQueries({
				queryKey: trpc.broadcast.list.queryKey(),
			});
			setArsipkan(null);
			setTab("HISTORY");
			notify.success("Dipindahkan ke Riwayat.");
		} catch (err) {
			setArsipkan(null);
			notify.error(adminErrorMessage(err));
		}
	}

	const kepala = (
		<div ref={panel}>
			<ModuleHeader
				title={kanal.judul}
				hero={{
					art: kanal.gambar,
					eyebrow: kanal.asal,
					stats: aktif.data &&
						riwayat.data && [
							{ label: "Baru", value: belumDibaca.length },
							{ label: "Aktif", value: itemAktif.length },
							{ label: "Riwayat", value: itemRiwayat.length },
						],
				}}
				primaryAction={
					bolehKelola
						? {
								label: kanal.buat,
								icon: <Plus size={18} weight="bold" />,
								onClick: buat,
								testId: "kabar-buat",
							}
						: undefined
				}
				testId="kabar-kepala"
			/>
		</div>
	);

	const daftar = (
		<DaftarModul
			label={
				tab === "ACTIVE" ? `${kanal.judul} aktif` : `Riwayat ${kanal.judul}`
			}
			tab={{
				label: "Status",
				nilai: tab,
				ubah: setTab,
				pilihan: [
					{ value: "ACTIVE", label: "Aktif" },
					{ value: "HISTORY", label: "Riwayat" },
				],
			}}
			cari={{
				label: `Cari ${kanal.judul}`,
				contoh: "Cari judul, isi, atau pengirim",
				nilai: kata,
				ubah: setKata,
			}}
			catatan={
				tab === "ACTIVE" && belumDibaca.length > 0
					? {
							teks: `${belumDibaca.length} belum dibaca`,
							aksi: "Tandai semua dibaca",
							onClick: () => tanda.tandai(belumDibaca.map((p) => p.id)),
						}
					: undefined
			}
			query={tab === "ACTIVE" ? aktif : riwayat}
			items={cocok}
			art={kanal.gambar}
			terpilih={pilihan.id}
			onBuka={pilihan.buka}
			baris={(p) => ({
				ikon:
					jenis === "INBOX" ? (
						<Avatar name={p.creatorName} />
					) : (
						React.createElement(
							p.status === "ACTIVE" ? kanal.Ikon : ClockCounterClockwise,
							{ size: 20 },
						)
					),
				judul: p.title,
				meta:
					jenis === "INBOX"
						? `${p.creatorName} · ${p.creatorRole} · ${formatRelativeTime(p.publishedAt)}`
						: `${p.creatorRole} · ${formatRelativeTime(p.publishedAt)}`,
				baru: p.status === "ACTIVE" && !tanda.dibaca.has(p.id),
				aksi: [
					p.status === "ACTIVE" &&
						!tanda.dibaca.has(p.id) && {
							label: "Tandai dibaca",
							pendek: "Dibaca",
							icon: <CheckCircle size={20} weight="bold" />,
							tone: "utama",
							onSelect: () => tanda.tandai([p.id]),
						},
					p.canEdit && {
						label: "Ubah",
						icon: <PencilSimple size={20} weight="bold" />,
						onSelect: () => setFormulir({ buka: true, lama: p }),
					},
					p.canArchive && {
						label: "Arsipkan",
						pendek: "Arsip",
						icon: <ClockCounterClockwise size={20} weight="bold" />,
						tone: "danger",
						onSelect: () => setArsipkan(p),
					},
				],
			})}
			kosong={
				tab === "ACTIVE"
					? {
							title: `${kanal.judul} kosong`,
							description: bolehKelola ? kanal.ajakan : kanal.kosong,
							action: bolehKelola ? (
								<Button
									variant="primary"
									leadingIcon={<Plus size={18} weight="bold" />}
									onClick={buat}
								>
									{kanal.buat}
								</Button>
							) : undefined,
						}
					: {
							title: "Riwayatnya masih kosong",
							description: "Yang berakhir atau diarsipkan pindah ke sini.",
						}
			}
		/>
	);

	let isi = null;
	if (terpilih)
		isi = (
			<IsiModul
				testId="kabar-isi"
				status={
					terpilih.status === "ACTIVE" ? (
						<StatusDot tone="success" label={sisaWaktu(terpilih.expiresAt)} />
					) : (
						<StatusDot
							tone="neutral"
							label={
								terpilih.archivedAt
									? `Diarsipkan ${waktuPenuh(terpilih.archivedAt)}`
									: `Berakhir ${waktuPenuh(terpilih.expiresAt)}`
							}
						/>
					)
				}
				judul={terpilih.title}
				meta={`${terpilih.creatorName}${terpilih.createdByUserId ? ` · ${terpilih.creatorRole}` : ""} · ${waktuPenuh(terpilih.publishedAt)}`}
				aksi={[
					terpilih.canEdit && {
						label: "Ubah",
						icon: <PencilSimple size={18} weight="bold" />,
						onClick: () => setFormulir({ buka: true, lama: terpilih }),
					},
					terpilih.canArchive && {
						label: "Arsipkan",
						icon: <ClockCounterClockwise size={18} weight="bold" />,
						onClick: () => setArsipkan(terpilih),
					},
				]}
			>
				<p className="rs-text-body k-isi-teks">
					<TeksBertaut>{terpilih.content}</TeksBertaut>
				</p>
				{terpilih.linkUrl && <TautanKabar tautan={terpilih.linkUrl} />}
			</IsiModul>
		);
	else if (pilihan.id && (aktif.isLoading || riwayat.isLoading))
		isi = <Skeleton className="h-28" />;
	else if (pilihan.id && (aktif.isError || riwayat.isError))
		isi = (
			<ErrorState
				onRetry={() => {
					aktif.refetch();
					riwayat.refetch();
				}}
				retrying={aktif.isFetching || riwayat.isFetching}
			/>
		);
	else if (pilihan.id)
		isi = (
			<EmptyState
				art={kanal.gambar}
				title="Tidak ditemukan"
				description="Mungkin tautannya salah, atau isinya sudah pergi duluan."
				action={
					<Button variant="secondary" onClick={pilihan.tutup}>
						{`Buka ${kanal.judul}`}
					</Button>
				}
			/>
		);

	return (
		<>
			<DuaPanel
				testId={`screen-${jenis}`}
				kepala={kepala}
				daftar={daftar}
				isi={isi}
				terpilih={pilihan.id}
				art={kanal.gambar}
				ajakan={{
					title: `Pilih ${kanal.sebut}`,
					description: "Isinya tampil di sini.",
				}}
			/>
			{bolehKelola && !pilihan.lebar && !pilihan.id && (
				<TombolMelayang
					panel={panel}
					label={kanal.buat}
					icon={<Plus size={20} weight="bold" />}
					onClick={buat}
				/>
			)}
			{bolehKelola && (
				<FormulirKabar
					kanal={kanal}
					open={formulir.buka}
					lama={formulir.lama}
					onOpenChange={(buka) => setFormulir((f) => ({ ...f, buka }))}
					onSelesai={(id) => {
						tanda.tandai([id]);
						setTab("ACTIVE");
						setKata("");
						notify.success(
							formulir.lama ? "Perubahan disimpan." : kanal.terkirim,
						);
						if (id !== pilihan.id) pilihan.buka(id);
					}}
				/>
			)}
			<Dialog
				open={Boolean(arsipkan)}
				onOpenChange={(buka) => !buka && setArsipkan(null)}
				icon={<ClockCounterClockwise size={26} weight="bold" />}
				title={`Arsipkan ${kanal.sebut} ini?`}
				description={`Langsung hilang dari daftar aktif ${kanal.penerima} dan tidak bisa diaktifkan lagi.`}
				confirmLabel="Arsipkan"
				confirmLoading={arsip.isPending}
				onConfirm={jalankanArsip}
			/>
		</>
	);
}
