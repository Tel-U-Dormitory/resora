"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	ArrowCounterClockwise,
	CalendarBlank,
	CheckCircle,
	HourglassMedium,
	PencilSimple,
	Plus,
	Prohibit,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { SelectField } from "@resora/ui/components/field";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { TabModul } from "@/components/pola/daftar-modul";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import {
	HalamanLapor,
	IsiCadangan,
	LembarCatatan,
	PILIHAN_GEDUNG,
	Sorotan,
	useAksi,
	useAksiAlamat,
} from "@/components/pola/lapor";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import { useAccess } from "@/components/providers";
import type { Kamar, Periode, StatusKamar } from "@/features/clean-dorm/bagian";
import {
	PetaKamar,
	statusKamar,
	tanggalPendek,
} from "@/features/clean-dorm/bagian";
import {
	DaftarPeriode,
	FormulirKamar,
	FormulirPeriode,
} from "@/features/clean-dorm/kelola";
import { LaporanKamar } from "@/features/clean-dorm/laporan";
import { useRouter } from "@/lib/navigasi";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

const DASAR = "/kebersihan";

const ART = "/assets/tile-tugas.svg";

const ikon = (Ikon: Icon) => <Ikon size={18} weight="bold" />;

function Kebersihan() {
	const { access } = useAccess();
	const router = useRouter();
	const kelola = hasPermission(access, "rooms.manage");
	const gedungSaya = access.session?.buildingCode ?? null;
	const pilihan = usePilihan(DASAR);
	const panel = React.useRef<HTMLDivElement>(null);
	// Pengelola boleh membuka gedung lain; tautan langsung ke kamar ikut memilih gedungnya.
	const [gedung, setGedung] = React.useState(
		() => (kelola && pilihan.id?.split("-")[0]) || gedungSaya || "1",
	);
	const [periodeId, setPeriodeId] = React.useState<string>();
	const [tab, setTab] = React.useState<"KAMAR" | "PERIODE">(
		gedungSaya ? "KAMAR" : "PERIODE",
	);
	const [saring, setSaring] = React.useState<StatusKamar | "SEMUA">("SEMUA");
	const [formPeriode, setFormPeriode] = React.useState<{
		buka: boolean;
		lama: Periode | null;
	}>({ buka: false, lama: null });
	const [formKamar, setFormKamar] = React.useState<{
		buka: boolean;
		lama: Kamar | null;
	}>({ buka: false, lama: null });
	const [lembar, setLembar] = React.useState<
		"nonaktifkan" | "nonaktif-daftar" | null
	>(null);
	React.useEffect(() => {
		const tujuan = pilihan.id?.split("-")[0];
		if (kelola && tujuan && tujuan !== gedung) setGedung(tujuan);
	}, [pilihan.id]);
	const query = useQuery({
		...trpc.cleanDorm.view.queryOptions({ gedung, periodeId }),
		placeholderData: (lama) => lama,
		retry: false,
	});
	const periodeQuery = useQuery({
		...trpc.cleanDorm.periods.queryOptions(),
		enabled: kelola,
		retry: false,
	});
	const aktifkan = useAksi(trpc.cleanDorm.setRoomActive, [trpc.cleanDorm.view]);
	const buatPeriode = () => setFormPeriode({ buka: true, lama: null });
	useAksiAlamat(DASAR, (aksi) => {
		if (aksi === "periode" && kelola) buatPeriode();
	});

	const data = query.data;
	const periode = data?.periode;
	const kamar = data?.kamar ?? [];
	// Kamar nonaktif tetap tampil bila sudah punya laporan pada periode ini.
	const tampil = kamar.filter(
		(k) => k.aktif || k.laporan?.status === "TERKIRIM",
	);
	const nonaktif = kamar.filter((k) => !k.aktif);
	const hitung = { SEMUA: tampil.length, BELUM: 0, DRAF: 0, TERKIRIM: 0 };
	for (const k of tampil) hitung[statusKamar(k)] += 1;
	const terpilih = kamar.find((k) => k.id === pilihan.id) ?? null;
	/** Kamar berikutnya yang belum terkirim: melanjutkan ke depan, lalu kembali ke awal. */
	const berikutnya = (dari: string | null) => {
		const i = tampil.findIndex((k) => k.id === dari);
		return (
			[...tampil.slice(i + 1), ...tampil.slice(0, Math.max(i, 0))].find(
				(k) => statusKamar(k) !== "TERKIRIM",
			) ?? null
		);
	};
	const mulai = berikutnya(null);
	const bisaIsi = data?.gedungku && periode?.status === "BUKA";
	// Di HP, pindah antarkamar tidak menumpuk riwayat: kembali selalu ke peta.
	const lompat = (id: string) => {
		router.replace(`${DASAR}/${id}`, { scroll: false });
		if (!pilihan.lebar) window.scrollTo(0, 0);
	};

	const aksiUtama =
		tab === "PERIODE"
			? {
					label: "Buka periode",
					icon: ikon(Plus),
					onClick: buatPeriode,
					testId: "kmr-periode-baru",
				}
			: bisaIsi &&
				mulai && {
					label: `Periksa kamar ${mulai.nomor}`,
					icon: ikon(CheckCircle),
					onClick: () => pilihan.buka(mulai.id),
					testId: "kmr-mulai",
				};
	const kepala = (
		<div ref={panel}>
			<ModuleHeader
				title="Kebersihan kamar"
				hero={{
					art: ART,
					eyebrow: tab === "PERIODE" ? "Semua gedung" : data?.gedungNama,
					stats:
						tab === "PERIODE"
							? periodeQuery.data && [
									{
										label: "Dibuka",
										value: periodeQuery.data.filter((p) => p.status === "BUKA")
											.length,
									},
									{
										label: "Akan datang",
										value: periodeQuery.data.filter((p) => p.status === "NANTI")
											.length,
									},
								]
							: periode && [
									{ label: "Terkirim", value: hitung.TERKIRIM },
									{ label: "Draf", value: hitung.DRAF },
									{ label: "Belum", value: hitung.BELUM },
								],
				}}
				primaryAction={aksiUtama || undefined}
				menu={
					tab === "KAMAR" && data?.gedungku
						? [
								{
									label: "Tambah kamar",
									icon: ikon(Plus),
									onSelect: () => setFormKamar({ buka: true, lama: null }),
								},
								{
									label: "Kamar nonaktif",
									icon: ikon(Prohibit),
									onSelect: () => setLembar("nonaktif-daftar"),
								},
							]
						: undefined
				}
			/>
		</div>
	);
	const tabModul = kelola && (
		<TabModul
			tab={{
				label: "Bagian",
				nilai: tab,
				ubah: (t) => {
					setTab(t);
					if (pilihan.id) pilihan.tutup();
				},
				pilihan: [
					{ value: "KAMAR", label: "Kamar" },
					{ value: "PERIODE", label: "Periode" },
				],
			}}
		/>
	);

	let peta: React.ReactNode;
	if (query.isLoading) peta = <Skeleton className="h-28" />;
	else if (query.isError || !data)
		peta = (
			<ErrorState onRetry={() => query.refetch()} retrying={query.isFetching} />
		);
	else {
		const cocok = tampil.filter(
			(k) => saring === "SEMUA" || statusKamar(k) === saring,
		);
		peta = (
			<>
				{(kelola || data.pilihanPeriode.length > 1) && (
					<div className="k-dua-isian">
						{kelola && (
							<SelectField
								label="Gedung"
								value={data.gedung}
								onChange={(e) => {
									setGedung(e.target.value);
									setPeriodeId(undefined);
									setSaring("SEMUA");
									if (pilihan.id) pilihan.tutup();
								}}
								options={PILIHAN_GEDUNG}
							/>
						)}
						{data.pilihanPeriode.length > 1 && (
							<SelectField
								label="Periode"
								value={periode?.id}
								onChange={(e) => {
									setPeriodeId(e.target.value);
									setSaring("SEMUA");
								}}
								options={data.pilihanPeriode.map((p) => ({
									value: p.id,
									label: p.nama,
								}))}
							/>
						)}
					</div>
				)}
				{!periode ? (
					<Sorotan
						Ikon={CalendarBlank}
						judul="Belum ada periode untuk gedung ini"
					>
						Tunggu Departemen Adaptif membuka periode dulu, ya. Santai.
					</Sorotan>
				) : periode.status === "BUKA" ? (
					mulai || !tampil.length ? (
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">
							{`Dibuka sampai ${tanggalPendek(periode.selesai)}`}
						</p>
					) : (
						<Sorotan Ikon={CheckCircle} judul="Semua kamar beres. Kinclong!">
							{`Periode ditutup ${tanggalPendek(periode.selesai)}.`}
						</Sorotan>
					)
				) : (
					<Sorotan
						Ikon={periode.status === "NANTI" ? HourglassMedium : CalendarBlank}
						judul={
							periode.status === "NANTI"
								? `Dibuka ${tanggalPendek(periode.mulai)}`
								: `Ditutup ${tanggalPendek(periode.selesai)}`
						}
					>
						{periode.status === "NANTI"
							? "Kamar belum bisa diperiksa."
							: "Hasilnya hanya bisa dibaca."}
					</Sorotan>
				)}
				{periode && (
					// biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain
					<div
						className="k-saring-kamar"
						role="group"
						aria-label="Saring kamar"
					>
						{(
							[
								["SEMUA", "Semua"],
								["BELUM", "Belum"],
								["DRAF", "Draf"],
								["TERKIRIM", "Terkirim"],
							] as const
						).map(([v, label]) => (
							<Chip
								key={v}
								selected={saring === v}
								count={hitung[v]}
								onSelectedChange={() => setSaring(v)}
							>
								{label}
							</Chip>
						))}
					</div>
				)}
				{cocok.length ? (
					<PetaKamar
						kamar={cocok}
						terpilih={pilihan.id}
						onBuka={pilihan.buka}
					/>
				) : (
					<EmptyState
						art={ART}
						title="Nggak ada kamar di sini"
						description="Coba pilih status lain, ya."
						action={
							<Button variant="secondary" onClick={() => setSaring("SEMUA")}>
								Lihat semua
							</Button>
						}
					/>
				)}
			</>
		);
	}
	const daftar = (
		<div className="k-daftar">
			{tabModul}
			{peta}
		</div>
	);

	let isi = null;
	if (terpilih && data) {
		const berikut = berikutnya(terpilih.id);
		isi = (
			<LaporanKamar
				key={`${terpilih.id}:${periode?.id}`}
				k={terpilih}
				data={data}
				berikut={berikut}
				bukaBerikut={() => berikut && lompat(berikut.id)}
				aksiKamar={
					data.gedungku
						? [
								{
									label: "Ubah nomor kamar",
									icon: ikon(PencilSimple),
									diMenu: true,
									onClick: () => setFormKamar({ buka: true, lama: terpilih }),
								},
								terpilih.aktif
									? {
											label: "Nonaktifkan kamar",
											icon: ikon(Prohibit),
											diMenu: true,
											tone: "danger",
											onClick: () => setLembar("nonaktifkan"),
										}
									: {
											label: "Aktifkan kamar",
											icon: ikon(ArrowCounterClockwise),
											diMenu: true,
											onClick: () =>
												aktifkan.jalan(
													{ id: terpilih.id, aktif: true },
													"Kamar diaktifkan.",
												),
										},
							]
						: []
				}
			/>
		);
	} else if (pilihan.id)
		isi = (
			<IsiCadangan
				query={query}
				art={ART}
				tutup={pilihan.tutup}
				judul="Kebersihan kamar"
			/>
		);

	const penuh = tab === "PERIODE" && !pilihan.id && (
		<div className="k-daftar">
			{tabModul}
			<DaftarPeriode
				query={periodeQuery}
				onBuat={buatPeriode}
				onUbah={(p) => setFormPeriode({ buka: true, lama: p })}
				onGedung={(g, p) => {
					setGedung(g);
					setPeriodeId(p);
					setSaring("SEMUA");
					setTab("KAMAR");
					window.scrollTo(0, 0);
				}}
			/>
		</div>
	);

	return (
		<>
			<DuaPanel
				testId="screen-KMR-01"
				kepala={kepala}
				daftar={daftar}
				isi={isi}
				penuh={penuh}
				terpilih={pilihan.id}
				art={ART}
				ajakan={{
					title: "Pilih kamar",
					description: bisaIsi
						? "Isi laporannya di sini. Drafnya tersimpan sendiri, jadi santai saja."
						: "Hasil inspeksinya tampil di sini.",
				}}
			/>
			{!pilihan.lebar && !pilihan.id && aksiUtama && (
				<TombolMelayang
					key={tab}
					panel={panel}
					label={aksiUtama.label}
					icon={aksiUtama.icon}
					onClick={aksiUtama.onClick}
				/>
			)}
			<FormulirPeriode
				open={formPeriode.buka}
				lama={formPeriode.lama}
				onOpenChange={(buka) => setFormPeriode((f) => ({ ...f, buka }))}
			/>
			<FormulirKamar
				open={formKamar.buka}
				lama={formKamar.lama}
				onOpenChange={(buka) => setFormKamar((f) => ({ ...f, buka }))}
				onSelesai={(id) => {
					setSaring("SEMUA");
					if (id !== pilihan.id) pilihan.buka(id);
				}}
			/>
			<LembarCatatan
				open={lembar === "nonaktifkan"}
				onOpenChange={(b) => setLembar(b ? "nonaktifkan" : null)}
				judul={`Nonaktifkan kamar ${terpilih?.nomor ?? ""}?`}
				keterangan="Kamar hilang dari peta dan tidak perlu diperiksa. Bisa diaktifkan lagi kapan saja."
				label="Alasan"
				aksi="Nonaktifkan"
				bahaya
				baris={3}
				tunggu={aktifkan.tunggu}
				onKirim={async (alasan) => {
					if (!terpilih) return;
					if (
						!(await aktifkan.jalan(
							{ id: terpilih.id, aktif: false, alasan },
							"Kamar dinonaktifkan.",
						))
					)
						return;
					setLembar(null);
					pilihan.tutup();
				}}
			/>
			<Sheet
				open={lembar === "nonaktif-daftar"}
				onOpenChange={(b) => setLembar(b ? "nonaktif-daftar" : null)}
				side="compact"
				title="Kamar nonaktif"
				description={data?.gedungNama}
			>
				{nonaktif.length ? (
					<ul className="k-terkait">
						{nonaktif.map((k) => (
							<li
								key={k.id}
								className="flex items-center justify-between gap-3 py-2"
							>
								<div className="min-w-0">
									<p className="rs-text-item">{`Kamar ${k.nomor}`}</p>
									<p className="rs-text-meta text-[var(--rs-ink-muted)]">
										{k.alasanNonaktif}
									</p>
								</div>
								<Button
									variant="secondary"
									size="sm"
									onClick={() =>
										aktifkan.jalan(
											{ id: k.id, aktif: true },
											`Kamar ${k.nomor} diaktifkan.`,
										)
									}
								>
									Aktifkan
								</Button>
							</li>
						))}
					</ul>
				) : (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						Semua kamar sedang aktif.
					</p>
				)}
			</Sheet>
		</>
	);
}

export function HalamanKebersihan() {
	return (
		<HalamanLapor title="Kebersihan kamar">
			<Kebersihan />
		</HalamanLapor>
	);
}
