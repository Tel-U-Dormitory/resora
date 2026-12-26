"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	ArrowsClockwise,
	Buildings,
	CalendarBlank,
	CheckCircle,
	ClipboardText,
	ClockCounterClockwise,
	HourglassMedium,
	PencilSimple,
	Plus,
	Ranking,
	Trash,
	UserCircle,
	UsersThree,
	X,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { SelectField } from "@resora/ui/components/field";
import { ProgressBar } from "@resora/ui/components/gauge";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { Skeleton } from "@resora/ui/components/skeleton";
import type { StatusDotProps } from "@resora/ui/components/status-dot";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import type { BarisDaftar } from "@/components/pola/daftar-modul";
import { DaftarModul } from "@/components/pola/daftar-modul";
import { DaftarData, masa } from "@/components/pola/data-profil";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import type { AksiIsi } from "@/components/pola/isi-modul";
import { IsiModul } from "@/components/pola/isi-modul";
import {
	Bagian,
	HalamanLapor,
	IsiCadangan,
	LembarCatatan,
	PILIHAN_GEDUNG,
	Riwayat,
	Sorotan,
	tanggalPenuh,
	useAksi,
	useAksiAlamat,
} from "@/components/pola/lapor";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import { useAccess } from "@/components/providers";
import { CredentialDialog } from "@/features/accounts/public";
import type { Anggota, Kredensial } from "@/features/dt/lembar";
import {
	FormulirCalon,
	LembarPerpanjang,
	LembarTugas,
} from "@/features/dt/lembar";
import { namaTriwulan, RincianSkor } from "@/features/dt/skor";
import { useRouter } from "@/lib/navigasi";
import { hasPermission } from "@/lib/rbac";
import { tanggalWib } from "@/lib/tanggal";
import { trpc } from "@/utils/trpc";

const DASAR = "/dt";

const ART = "/assets/tile-jabatan.svg";

type Keadaan = Anggota["keadaan"];
type TabStatus = "AKTIF" | "CALON" | "SELESAI";
type Tab = TabStatus | "SKOR";
type Beralasan = "tolak" | "akhiri" | "arsipkan";
type Lembar = Beralasan | "aktifkan" | "reset" | "tugas" | "perpanjang";

const KEADAAN: Record<
	Keadaan,
	{ label: string; tone: StatusDotProps["tone"] }
> = {
	CALON: { label: "Calon", tone: "info" },
	AKTIF: { label: "Aktif", tone: "success" },
	HABIS: { label: "Habis masa", tone: "warning" },
	BERAKHIR: { label: "Berakhir", tone: "neutral" },
	DITOLAK: { label: "Ditolak", tone: "neutral" },
};

const TAB: Record<TabStatus, readonly Keadaan[]> = {
	AKTIF: ["AKTIF", "HABIS"],
	CALON: ["CALON"],
	SELESAI: ["BERAKHIR", "DITOLAK"],
};

const tabUntuk = (a: Anggota): TabStatus =>
	a.keadaan === "CALON"
		? "CALON"
		: TAB.AKTIF.includes(a.keadaan)
			? "AKTIF"
			: "SELESAI";

const SEGERA = 30;

const ikon = (Ikon: Icon) => <Ikon size={18} weight="bold" />;

const rentang = (a: Pick<Anggota, "mulai" | "akhir">) =>
	masa({ startsOn: a.mulai, endsOn: a.akhir });

/** Sisa masa dalam kata; hanya disebut bila perlu diperhatikan. */
const sisaMasa = (a: Pick<Anggota, "keadaan" | "sisaHari">) =>
	a.keadaan === "HABIS"
		? `Habis ${-a.sisaHari} hari lalu`
		: a.keadaan === "AKTIF" && a.sisaHari <= SEGERA
			? a.sisaHari
				? `${a.sisaHari} hari lagi`
				: "Hari terakhir"
			: null;

const Partisipasi = ({ p }: { p: Anggota["partisipasi"] }) =>
	p.diundang === 0 ? (
		<p className="rs-text-support text-[var(--rs-ink-muted)]">
			Belum pernah diundang ke kegiatan. Sebentar lagi, mungkin.
		</p>
	) : (
		<dl className="k-hitung">
			{(
				[
					["Diundang", p.diundang],
					["Hadir", p.hadir],
					["Belum absen", p.belum],
					["Tidak hadir", p.absen],
					["Kepanitiaan", p.kepanitiaan],
				] as const
			).map(([label, n]) => (
				<div key={label}>
					<dd className="rs-text-section rs-tabular">{n}</dd>
					<dt className="rs-text-meta text-[var(--rs-ink-muted)]">{label}</dt>
				</div>
			))}
		</dl>
	);

// ---------- Sisi pengelola ----------
function KelolaDt() {
	const { access } = useAccess();
	const semuaGedung = hasPermission(access, "dt.manage");
	const pilihan = usePilihan(DASAR);
	const panel = React.useRef<HTMLDivElement>(null);
	const query = useQuery({ ...trpc.dt.list.queryOptions(), retry: false });
	const [tab, setTab] = React.useState<Tab>("AKTIF");
	const [kata, setKata] = React.useState("");
	const [gedung, setGedung] = React.useState("");
	const [arsip, setArsip] = React.useState(false);
	/** Kosong berarti triwulan yang sedang berjalan. */
	const [triwulan, setTriwulan] = React.useState("");
	const [formulir, setFormulir] = React.useState<{
		buka: boolean;
		lama: Anggota | null;
	}>({ buka: false, lama: null });
	const skorQuery = useQuery({
		...trpc.dt.scores.queryOptions(
			triwulan ? { triwulan: Number(triwulan) } : {},
		),
		enabled: tab === "SKOR" || Boolean(pilihan.id),
		retry: false,
	});
	const [lembar, setLembar] = React.useState<Lembar | null>(null);
	const [kredensial, setKredensial] = React.useState<Kredensial>(null);
	const segar = [trpc.dt.list];
	const aktifkan = useAksi(trpc.dt.activate, segar);
	const reset = useAksi(trpc.dt.resetPassword, segar);
	const beralasan = {
		tolak: useAksi(trpc.dt.reject, segar),
		akhiri: useAksi(trpc.dt.end, segar),
		arsipkan: useAksi(trpc.dt.archive, segar),
	};
	const tambah = () => setFormulir({ buka: true, lama: null });
	useAksiAlamat(DASAR, (aksi) => {
		if (aksi === "baru") tambah();
	});

	const semua = query.data ?? [];
	const hidup = semua.filter((a) => !a.arsip);
	const jumlah = (t: TabStatus) =>
		hidup.filter((a) => TAB[t].includes(a.keadaan)).length;
	const skor = new Map(
		(skorQuery.data?.anggota ?? []).map((s) => [s.id, s] as const),
	);
	const cocok = semua
		.filter(
			(a) =>
				(tab === "SKOR"
					? skor.has(a.id)
					: TAB[tab].includes(a.keadaan) &&
						(tab === "SELESAI" ? a.arsip === arsip : !a.arsip)) &&
				(!gedung || a.gedung === gedung) &&
				`${a.nama} ${a.nim} ${a.program}`
					.toLowerCase()
					.includes(kata.trim().toLowerCase()),
		)
		// Yang masanya paling dekat habis tampil lebih dulu.
		.sort((a, b) =>
			tab === "AKTIF"
				? a.akhir.localeCompare(b.akhir) || a.nama.localeCompare(b.nama)
				: tab === "SKOR"
					? (skor.get(b.id)?.total ?? 0) - (skor.get(a.id)?.total ?? 0) ||
						a.nama.localeCompare(b.nama)
					: 0,
		);
	const a = semua.find((x) => x.id === pilihan.id) ?? null;
	React.useEffect(() => {
		if (a) setTab((t) => (t === "SKOR" ? t : tabUntuk(a)));
	}, [a?.id, a?.keadaan]);
	const skorA = a ? skor.get(a.id) : undefined;
	const perhatian = hidup.filter((x) => sisaMasa(x));
	const ikat = (nama: Lembar) => ({
		open: lembar === nama,
		onOpenChange: (b: boolean) => setLembar(b ? nama : null),
	});

	const kepala = (
		<div ref={panel}>
			<ModuleHeader
				title="Dorm Team"
				hero={{
					art: ART,
					eyebrow: "Keanggotaan",
					stats: query.data && [
						{
							label: "Aktif",
							value: hidup.filter((x) => x.keadaan === "AKTIF").length,
						},
						{ label: "Calon", value: jumlah("CALON") },
						{
							label: semuaGedung ? "Perpanjang" : "Segera habis",
							value: perhatian.length,
						},
					],
				}}
				primaryAction={{
					label: "Tambah calon",
					icon: ikon(Plus),
					onClick: tambah,
					testId: "dt-tambah",
				}}
			/>
		</div>
	);

	const aksiBaris = (x: Anggota): BarisDaftar["aksi"] => {
		const buka = (nama: Lembar) => () => {
			pilihan.buka(x.id);
			setLembar(nama);
		};
		const perpanjang = semuaGedung && {
			label: "Perpanjang",
			pendek: "Masa",
			icon: ikon(CalendarBlank),
			tone: "utama" as const,
			onSelect: buka("perpanjang"),
		};
		const arsipkan = semuaGedung &&
			!x.arsip && {
				label: "Arsipkan",
				pendek: "Arsip",
				icon: ikon(ClockCounterClockwise),
				onSelect: buka("arsipkan"),
			};
		const aksi: Partial<Record<Keadaan, BarisDaftar["aksi"]>> = {
			CALON: [
				{
					label: "Aktifkan",
					icon: ikon(CheckCircle),
					tone: "utama",
					onSelect: buka("aktifkan"),
				},
				{
					label: "Ubah data",
					pendek: "Ubah",
					icon: ikon(PencilSimple),
					onSelect: () => setFormulir({ buka: true, lama: x }),
				},
				{
					label: "Tolak",
					icon: ikon(X),
					tone: "danger",
					onSelect: buka("tolak"),
				},
			],
			AKTIF: [
				perpanjang,
				{
					label: "Penugasan",
					pendek: "Tugas",
					icon: ikon(Buildings),
					onSelect: buka("tugas"),
				},
			],
			HABIS: [perpanjang, arsipkan],
		};
		return aksi[x.keadaan] ?? [arsipkan];
	};
	const daftar = (
		<DaftarModul
			label="Anggota Dorm Team"
			tab={{
				label: "Status anggota",
				nilai: tab,
				ubah: (t) => {
					setTab(t);
					if (pilihan.id) pilihan.tutup();
				},
				pilihan: [
					{ value: "AKTIF", label: "Aktif" },
					{
						value: "CALON",
						label: "Calon",
						badge: jumlah("CALON") || undefined,
					},
					{ value: "SELESAI", label: "Selesai" },
					{ value: "SKOR", label: "Skor", testId: "dt-tab-skor" },
				],
			}}
			cari={{
				label: "Cari anggota",
				contoh: "Cari nama, NIM, atau program",
				nilai: kata,
				ubah: setKata,
				filter:
					semuaGedung || tab === "SELESAI" || tab === "SKOR"
						? {
								activeCount:
									(gedung ? 1 : 0) +
									(tab === "SELESAI" && arsip ? 1 : 0) +
									(tab === "SKOR" && triwulan ? 1 : 0),
								onReset: () => {
									setGedung("");
									setArsip(false);
									setTriwulan("");
								},
								content: (
									<>
										{semuaGedung && (
											<SelectField
												label="Gedung"
												value={gedung}
												onChange={(e) => setGedung(e.target.value)}
												options={[
													{ value: "", label: "Semua gedung" },
													...PILIHAN_GEDUNG,
												]}
											/>
										)}
										{tab === "SKOR" && (
											<SelectField
												label="Triwulan"
												value={triwulan}
												onChange={(e) => setTriwulan(e.target.value)}
												options={[
													{ value: "", label: "Yang sedang berjalan" },
													...["1", "2", "3", "4"].map((nomor) => ({
														value: nomor,
														label: `Triwulan ${nomor}`,
													})),
												]}
											/>
										)}
										{tab === "SELESAI" && (
											<SelectField
												label="Arsip"
												value={arsip ? "ya" : ""}
												onChange={(e) => setArsip(e.target.value === "ya")}
												options={[
													{ value: "", label: "Belum diarsipkan" },
													{ value: "ya", label: "Yang diarsipkan" },
												]}
											/>
										)}
									</>
								),
							}
						: undefined,
			}}
			catatan={
				tab === "SKOR" &&
				skorQuery.data?.triwulan && {
					teks: semuaGedung
						? namaTriwulan(skorQuery.data.triwulan)
						: `${namaTriwulan(skorQuery.data.triwulan)}. Peringkat di antara DT gedungmu.`,
				}
			}
			query={
				tab === "SKOR" && !query.isLoading && !query.isError ? skorQuery : query
			}
			items={cocok}
			art={ART}
			terpilih={pilihan.id}
			onBuka={pilihan.buka}
			baris={(x) => ({
				ikon:
					tab === "SKOR" && skor.get(x.id)?.peringkat ? (
						<span className="rs-text-item rs-tabular">
							{skor.get(x.id)?.peringkat}
						</span>
					) : (
						<UserCircle size={20} />
					),
				judul: x.nama,
				meta: [x.gedungNama, x.program].filter(Boolean).join(" · "),
				penanda:
					tab === "SKOR" ? (
						<span className="rs-text-item rs-tabular">
							{skor.get(x.id)?.total ?? 0} poin
						</span>
					) : tab === "AKTIF" ? (
						sisaMasa(x) && (
							<Badge tone="warning" showDot={false}>
								{sisaMasa(x)}
							</Badge>
						)
					) : (
						tab === "SELESAI" && (
							<Badge tone="neutral" showDot={false}>
								{KEADAAN[x.keadaan].label}
							</Badge>
						)
					),
				aksi: aksiBaris(x),
			})}
			kosong={
				tab === "CALON"
					? {
							title: "Belum ada calon, nih",
							description:
								"Calon yang kamu daftarkan nunggu di sini sampai diaktifkan.",
							action: (
								<Button
									variant="primary"
									leadingIcon={ikon(Plus)}
									onClick={tambah}
								>
									Tambah calon
								</Button>
							),
						}
					: tab === "AKTIF"
						? {
								title: "Belum ada anggota aktif",
								description: "Aktifkan calon untuk memulai masa tugasnya.",
							}
						: tab === "SKOR"
							? {
									title: "Belum ada skor",
									description:
										"Belum ada Dorm Team yang bertugas di triwulan ini.",
								}
							: {
									title: "Belum ada yang selesai",
									description:
										"Anggota yang berakhir atau ditolak muncul di sini.",
								}
			}
		/>
	);

	let isi = null;
	if (a) {
		const ubahTugas = {
			label: "Penugasan",
			icon: ikon(Buildings),
			onClick: () => setLembar("tugas"),
		};
		const perpanjang = semuaGedung && {
			label: "Perpanjang",
			icon: ikon(CalendarBlank),
			onClick: () => setLembar("perpanjang"),
			utama: a.keadaan === "HABIS",
		};
		const arsipkan = semuaGedung && {
			label: "Arsipkan",
			icon: ikon(ClockCounterClockwise),
			onClick: () => setLembar("arsipkan"),
		};
		const aksi: Record<Keadaan, (AksiIsi | false)[]> = {
			CALON: [
				{
					label: "Aktifkan",
					icon: ikon(CheckCircle),
					onClick: () => setLembar("aktifkan"),
					utama: true,
				},
				{ label: "Tolak", icon: ikon(X), onClick: () => setLembar("tolak") },
				{
					label: "Ubah data",
					icon: ikon(PencilSimple),
					onClick: () => setFormulir({ buka: true, lama: a }),
				},
			],
			AKTIF: [
				ubahTugas,
				perpanjang,
				{
					label: "Reset kata sandi",
					icon: ikon(ArrowsClockwise),
					onClick: () => setLembar("reset"),
				},
				{
					label: "Akhiri keanggotaan",
					icon: ikon(Trash),
					onClick: () => setLembar("akhiri"),
					tone: "danger",
				},
			],
			HABIS: [perpanjang, arsipkan],
			BERAKHIR: a.arsip ? [] : [arsipkan],
			DITOLAK: a.arsip ? [] : [arsipkan],
		};
		const akhir = a.riwayat.find(
			(r) => r.catatan && /Ditolak|diakhiri/.test(r.apa),
		);
		isi = (
			<IsiModul
				testId="dt-isi"
				status={
					<StatusDot
						{...KEADAAN[a.keadaan]}
						label={[KEADAAN[a.keadaan].label, a.arsip && "diarsipkan"]
							.filter(Boolean)
							.join(", ")}
					/>
				}
				judul={a.nama}
				meta={`${a.periode} · ${a.gedungNama}`}
				aksi={aksi[a.keadaan]}
			>
				{a.keadaan === "HABIS" && (
					<Sorotan Ikon={HourglassMedium} judul={`${sisaMasa(a)}`}>
						{semuaGedung
							? "Akunnya sudah tidak bisa masuk. Perpanjang masanya, atau arsipkan bila sudah selesai."
							: "Akunnya sudah tidak bisa masuk. Hubungi Departemen Adaptif kalau masanya mau diperpanjang."}
					</Sorotan>
				)}
				{a.keadaan === "AKTIF" && sisaMasa(a) && (
					<Sorotan
						Ikon={HourglassMedium}
						judul={`Masanya tinggal ${sisaMasa(a)}`}
					>
						Setelah itu akunnya otomatis tidak bisa masuk.
					</Sorotan>
				)}
				{["BERAKHIR", "DITOLAK"].includes(a.keadaan) && akhir && (
					<Sorotan Ikon={ClipboardText} judul={akhir.apa}>
						{`Alasan: ${akhir.catatan}`}
					</Sorotan>
				)}
				<DaftarData
					className="k-data-rapat"
					data={[
						{ label: "Gedung", nilai: a.gedungNama, ikon: "dorm" },
						{
							label: "Program kerja",
							nilai: a.program || "Belum ditentukan",
							ikon: "form",
						},
						{ label: "Masa tugas", nilai: rentang(a), ikon: "calendar" },
						{ label: "NIM", nilai: a.nim, ikon: "admin" },
						{ label: "Email", nilai: a.email, ikon: "inbox" },
						{ label: "Catatan pengelola", nilai: a.catatan, ikon: "form" },
					]}
				/>
				{["AKTIF", "HABIS", "BERAKHIR"].includes(a.keadaan) && (
					<Bagian judul="Skor">
						{skorQuery.isLoading ? (
							<Skeleton className="h-28" />
						) : skorQuery.isError ? (
							<ErrorState
								onRetry={() => skorQuery.refetch()}
								retrying={skorQuery.isFetching}
							/>
						) : skorA ? (
							<RincianSkor
								skor={{ ...skorA, triwulan: skorQuery.data?.triwulan ?? null }}
								peringkat={skorA.peringkat}
							/>
						) : (
							<p className="rs-text-support text-[var(--rs-ink-muted)]">
								Tidak bertugas di triwulan ini.
							</p>
						)}
					</Bagian>
				)}
				{["AKTIF", "HABIS", "BERAKHIR"].includes(a.keadaan) && (
					<Bagian judul="Partisipasi">
						<Partisipasi p={a.partisipasi} />
					</Bagian>
				)}
				<Bagian judul="Riwayat">
					<Riwayat items={a.riwayat} />
				</Bagian>
			</IsiModul>
		);
	} else if (pilihan.id)
		isi = (
			<IsiCadangan
				query={query}
				art={ART}
				tutup={pilihan.tutup}
				judul="Dorm Team"
			/>
		);

	const alasan = (
		nama: Beralasan,
		judul: string,
		keterangan: string,
		aksi: string,
		bahaya: boolean,
		pesan: string,
	) => (
		<LembarCatatan
			{...ikat(nama)}
			judul={judul}
			keterangan={keterangan}
			label="Alasan"
			aksi={aksi}
			bahaya={bahaya}
			baris={3}
			tunggu={beralasan[nama].tunggu}
			onKirim={async (teks) => {
				if (
					a &&
					(await beralasan[nama].jalan({ id: a.id, alasan: teks }, pesan))
				)
					setLembar(null);
			}}
		/>
	);

	return (
		<>
			<DuaPanel
				testId="screen-DT-01"
				kepala={kepala}
				daftar={daftar}
				isi={isi}
				terpilih={pilihan.id}
				art={ART}
				ajakan={{
					title: "Pilih anggota",
					description: "Pilih anggotanya, nanti ceritanya muncul di sini.",
				}}
			/>
			{!pilihan.lebar && !pilihan.id && (
				<TombolMelayang
					panel={panel}
					label="Tambah calon"
					icon={<Plus size={20} weight="bold" />}
					onClick={tambah}
				/>
			)}
			<FormulirCalon
				open={formulir.buka}
				lama={formulir.lama}
				gedungSendiri={
					semuaGedung ? null : (access.session?.buildingCode ?? "")
				}
				onOpenChange={(buka) => setFormulir((f) => ({ ...f, buka }))}
				onSelesai={(id) => {
					setKata("");
					setGedung("");
					setTab("CALON");
					if (id !== pilihan.id) pilihan.buka(id);
				}}
			/>
			{a && (
				<>
					<Dialog
						{...ikat("aktifkan")}
						title={`Aktifkan ${a.nama}?`}
						description={
							a.mulai > tanggalWib()
								? `Akunnya dibuat sekarang, tetapi baru bisa dipakai mulai ${tanggalPenuh(a.mulai)}.`
								: "Akunnya langsung bisa dipakai. Kata sandi sementaranya hanya tampil sekali."
						}
						confirmLabel="Aktifkan"
						confirmLoading={aktifkan.tunggu}
						onConfirm={async () => {
							const hasil = await aktifkan.jalan(
								{ id: a.id },
								"Calon diaktifkan.",
							);
							setLembar(null);
							if (hasil) setKredensial(hasil.kredensial);
						}}
					/>
					<Dialog
						{...ikat("reset")}
						title={`Reset kata sandi ${a.nama}?`}
						description="Kata sandi lamanya langsung tidak berlaku. Kata sandi sementara hanya tampil sekali."
						confirmLabel="Reset"
						confirmLoading={reset.tunggu}
						onConfirm={async () => {
							const hasil = await reset.jalan({ id: a.id });
							setLembar(null);
							if (hasil) setKredensial(hasil.kredensial);
						}}
					/>
					<LembarTugas {...ikat("tugas")} a={a} bisaPindah={semuaGedung} />
					<LembarPerpanjang
						{...ikat("perpanjang")}
						a={a}
						onKredensial={setKredensial}
					/>
					{alasan(
						"tolak",
						"Tolak calon ini?",
						`${a.nama} tidak akan dibuatkan akun.`,
						"Tolak",
						true,
						"Calon ditolak.",
					)}
					{alasan(
						"akhiri",
						"Akhiri keanggotaan?",
						`${a.nama} langsung tidak bisa masuk. Riwayatnya tetap tersimpan.`,
						"Akhiri",
						true,
						"Keanggotaan diakhiri.",
					)}
					{alasan(
						"arsipkan",
						"Arsipkan?",
						"Datanya pindah ke arsip dan tidak bisa diaktifkan lagi dari sini.",
						"Arsipkan",
						false,
						"Diarsipkan.",
					)}
				</>
			)}
			<CredentialDialog
				credential={kredensial}
				onClose={() => setKredensial(null)}
			/>
		</>
	);
}

// ---------- Sisi DT ----------
function KeanggotaanSaya() {
	const router = useRouter();
	const query = useQuery({ ...trpc.dt.mine.queryOptions(), retry: false });
	const skorQuery = useQuery({
		...trpc.dt.myScore.queryOptions({}),
		enabled: Boolean(query.data),
		retry: false,
	});
	const a = query.data;
	if (query.isLoading) return <Skeleton className="h-28" />;
	if (query.isError)
		return (
			<ErrorState onRetry={() => query.refetch()} retrying={query.isFetching} />
		);
	if (!a)
		return (
			<EmptyState
				art={ART}
				title="Keanggotaan belum tercatat"
				description="Hubungi Departemen Adaptif untuk memeriksanya."
			/>
		);
	const lama = (Date.parse(a.akhir) - Date.parse(a.mulai)) / 86_400_000;
	return (
		<div className="flex flex-col gap-4" data-testid="screen-DT-02">
			<HeroPanel
				eyebrow={a.periode}
				title="Keanggotaan kamu"
				art={ART}
				stats={[
					{ label: "Hari tersisa", value: a.sisaHari },
					{ label: "Diundang", value: a.partisipasi.diundang },
					{ label: "Hadir", value: a.partisipasi.hadir },
				]}
			/>
			<div className="k-kisi">
				<Card className="k-rekap-kartu">
					<div className="flex items-center justify-between gap-3">
						<h2 className="rs-text-card-title">Masa tugas</h2>
						<span className="rs-text-meta">
							<StatusDot {...KEADAAN[a.keadaan]} />
						</span>
					</div>
					<ProgressBar
						ariaLabel="Masa tugas yang sudah dijalani"
						value={100 - (100 * a.sisaHari) / lama}
					/>
					<p className="rs-text-meta text-[var(--rs-ink-muted)]">
						{rentang(a)}
					</p>
					{a.sisaHari <= SEGERA && (
						<Sorotan
							Ikon={HourglassMedium}
							judul={
								a.sisaHari
									? `Tinggal ${a.sisaHari} hari`
									: "Hari ini hari terakhirmu"
							}
						>
							Masih betah? Hubungi Departemen Adaptif buat memperpanjang.
						</Sorotan>
					)}
					<DaftarData
						data={[
							{
								label: "Gedung penempatan",
								nilai: a.gedungNama,
								ikon: "dorm",
							},
							{
								label: "Program kerja",
								nilai: a.program || "Belum ditentukan",
								ikon: "form",
							},
						]}
					/>
				</Card>
				<Card className="k-rekap-kartu" data-testid="dt-skor-saya">
					<h2 className="rs-text-card-title">Skor kamu</h2>
					{skorQuery.isError ? (
						<ErrorState
							onRetry={() => skorQuery.refetch()}
							retrying={skorQuery.isFetching}
						/>
					) : skorQuery.data ? (
						<RincianSkor skor={skorQuery.data} />
					) : (
						<Skeleton className="h-28" />
					)}
					<Button
						variant="secondary"
						leadingIcon={ikon(Ranking)}
						onClick={() => router.push("/leaderboard")}
					>
						Lihat leaderboard
					</Button>
				</Card>
				<Card className="k-rekap-kartu">
					<h2 className="rs-text-card-title">Partisipasi</h2>
					<Partisipasi p={a.partisipasi} />
					<Button
						variant="secondary"
						leadingIcon={ikon(UsersThree)}
						onClick={() => router.push("/kegiatan")}
					>
						Lihat kegiatan
					</Button>
				</Card>
				<Card className="k-rekap-kartu">
					<h2 className="rs-text-card-title">Riwayat</h2>
					<Riwayat items={a.riwayat} />
				</Card>
			</div>
		</div>
	);
}

export function HalamanDt() {
	const { access } = useAccess();
	return (
		<HalamanLapor title="Dorm Team">
			{hasPermission(access, "dt.members") ? <KelolaDt /> : <KeanggotaanSaya />}
		</HalamanLapor>
	);
}
