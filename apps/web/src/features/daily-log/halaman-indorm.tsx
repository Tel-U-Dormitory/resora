"use client";

import { CaretLeft, ChatCircleText, Plus } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Skeleton } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { TabModul } from "@/components/pola/daftar-modul";
import { usePilihan } from "@/components/pola/dua-panel";
import {
	HalamanLapor,
	IsiCadangan,
	useAksi,
	useAksiAlamat,
} from "@/components/pola/lapor";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import { useAccess } from "@/components/providers";
import type { Komentar, Momen } from "@/features/daily-log/bagian";
import {
	DASAR,
	DaftarKomentar,
	FormulirMomen,
	Hati,
	KartuMomen,
	LembarKomentar,
	LembarPenyuka,
	NAMA_JENIS,
	TOPIK,
	TulisKomentar,
	useSuka,
} from "@/features/daily-log/bagian";
import { entri } from "@/lib/entri";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

const ART = "/assets/tile-dokumen.svg";

/** Petak foto ala galeri; postingan tanpa foto tampil sebagai kutipan. */
const Petak = ({
	items,
	onBuka,
}: {
	items: readonly Momen[];
	onBuka: (id: string) => void;
}) => (
	<ul className="k-galeri">
		{items.map((b) => (
			<li key={b.id}>
				<button
					type="button"
					onClick={() => onBuka(b.id)}
					aria-label={`Buka postingan ${b.penulis}: ${b.teks.slice(0, 60) || "foto"}`}
				>
					{b.foto[0] ? (
						<img src={b.foto[0].url} alt="" loading="lazy" />
					) : (
						<span className="k-galeri-kata">{b.teks}</span>
					)}
					<span className="k-galeri-angka rs-text-chip rs-tabular">
						<Hati isi size={14} />
						{b.suka.length}
						<ChatCircleText size={14} weight="bold" aria-hidden="true" />
						{b.komentar.length}
					</span>
				</button>
			</li>
		))}
	</ul>
);

function BeritaAcara() {
	const { access } = useAccess();
	const bolehTulis = hasPermission(access, "daily_log.write");
	const pengawas = hasPermission(access, "home.ditmawa");
	const pilihan = usePilihan(DASAR);
	const panel = React.useRef<HTMLDivElement>(null);
	const gulir = React.useRef(0);
	const query = useQuery({
		...trpc.dailyLog.list.queryOptions(),
		retry: false,
	});
	const [tab, setTab] = React.useState<"LINIMASA" | "GALERI" | "SAYA">(
		"LINIMASA",
	);
	const [topik, setTopik] = React.useState("");
	const [jenis, setJenis] = React.useState("");
	const [kata, setKata] = React.useState("");
	const [formulir, setFormulir] = React.useState<{
		buka: boolean;
		lama: Momen | null;
	}>({ buka: false, lama: null });
	// Isi lembar tetap diingat saat menutup supaya animasinya tidak kosong.
	const [lembar, setLembar] = React.useState<{
		jenis: "KOMENTAR" | "SUKA" | null;
		id: string | null;
	}>({ jenis: null, id: null });
	const [hapus, setHapus] = React.useState<{
		buka: boolean;
		b?: Momen;
		k?: Komentar;
	}>({ buka: false });
	const [teks, setTeks] = React.useState("");
	const suka = useSuka();
	const hapusMomen = useAksi(trpc.dailyLog.remove, [trpc.dailyLog.list]);
	const hapusKomentar = useAksi(trpc.dailyLog.removeComment, [
		trpc.dailyLog.list,
	]);
	const buat = () => setFormulir({ buka: true, lama: null });
	useAksiAlamat(DASAR, (aksi) => {
		if (aksi === "baru" && bolehTulis) buat();
	});

	const semua = query.data ?? [];
	const terpilih = semua.find((b) => b.id === pilihan.id) ?? null;
	const diLembar = semua.find((b) => b.id === lembar.id) ?? null;
	const pekanIni = semua.filter(
		(b) => Date.now() - Date.parse(b.dibuatPada) < 7 * 864e5,
	);
	const teramai = pekanIni
		.slice()
		.sort(
			(a, b) =>
				b.suka.length + b.komentar.length - (a.suka.length + a.komentar.length),
		)
		.slice(0, 4);
	const cari = tab === "GALERI" ? kata.trim().toLowerCase() : "";
	const tampil = semua.filter(
		(b) =>
			(tab !== "SAYA" || b.milikku) &&
			(!topik || b.topik === topik) &&
			(!jenis || b.penulisJenis === jenis) &&
			`${b.teks} ${b.penulis} ${b.gedungNama ?? ""}`
				.toLowerCase()
				.includes(cari),
	);

	// Linimasa tetap terpasang saat satu postingan dibuka; posisinya dikembalikan sesudahnya.
	React.useLayoutEffect(() => {
		setTeks("");
		window.scrollTo(0, pilihan.id ? 0 : gulir.current);
	}, [pilihan.id]);
	const buka = (id: string) => {
		gulir.current = window.scrollY;
		pilihan.buka(id);
	};
	const kartu = (b: Momen, utuh?: boolean) => (
		<KartuMomen
			key={b.id}
			b={b}
			utuh={utuh}
			onSuka={suka}
			onKomentar={() =>
				utuh
					? document
							.querySelector<HTMLElement>(".k-tulis-komentar input")
							?.focus()
					: setLembar({ jenis: "KOMENTAR", id: b.id })
			}
			onPenyuka={() => setLembar({ jenis: "SUKA", id: b.id })}
			onUbah={() => setFormulir({ buka: true, lama: b })}
			onHapus={() => setHapus({ buka: true, b })}
		/>
	);
	const tanyaKomentar = (b: Momen) => (k: Komentar) =>
		setHapus({ buka: true, b, k });
	async function jalankanHapus() {
		const { b, k } = hapus;
		if (!b) return;
		const hasil = k
			? await hapusKomentar.jalan(
					{ id: b.id, komentarId: k.id },
					"Komentar dihapus.",
				)
			: await hapusMomen.jalan({ id: b.id }, "Postingan dihapus.");
		setHapus((x) => ({ ...x, buka: false }));
		if (hasil && !k && pilihan.id) pilihan.tutup();
	}

	const tombolBuat = bolehTulis && (
		<Button
			variant="primary"
			leadingIcon={<Plus size={18} weight="bold" />}
			onClick={buat}
		>
			Buat postingan
		</Button>
	);
	let isi: React.ReactNode;
	if (query.isLoading)
		isi = (
			<div className="grid gap-4">
				<Skeleton />
				<Skeleton />
			</div>
		);
	else if (query.isError)
		isi = (
			<ErrorState onRetry={() => query.refetch()} retrying={query.isFetching} />
		);
	else if (tampil.length === 0)
		isi = cari ? (
			<EmptyState
				art={ART}
				title="Hmm, nggak ketemu"
				description="Coba kata lain, nama orang, atau nama gedung. Pasti ada di suatu tempat."
				action={
					<Button variant="secondary" onClick={() => setKata("")}>
						Hapus pencarian
					</Button>
				}
			/>
		) : (
			<EmptyState
				art="/assets/galih-tawa.webp"
				title={
					tab === "SAYA" ? "Kamu belum pernah posting, lho" : "Sepi amat, ya"
				}
				description={
					pengawas
						? "Postingan SR dan Dorm Team bakal muncul di sini."
						: "Jaga malam, nobar, atau cuma mau bilang hai? Semuanya boleh."
				}
				action={tombolBuat}
			/>
		);
	else
		isi =
			tab === "GALERI" ? (
				<Petak items={tampil} onBuka={buka} />
			) : (
				<div className="k-linimasa">{tampil.map((b) => kartu(b))}</div>
			);

	return (
		<>
			<div className="k-momen-halaman" hidden={Boolean(pilihan.id)}>
				<div ref={panel}>
					<ModuleHeader
						title="inDorm"
						hero={{
							art: ART,
							eyebrow: pengawas
								? "SR dan DT, hanya dibaca"
								: "Cerita anak asrama",
							note:
								query.data &&
								(pekanIni.length
									? `${pekanIni.length} momen baru pekan ini. Jangan sampai ketinggalan!`
									: pengawas
										? "Pekan ini masih sepi."
										: "Pekan ini masih sepi. Kamu duluan yang cerita?"),
						}}
						primaryAction={
							bolehTulis
								? {
										label: "Buat postingan",
										icon: <Plus size={18} weight="bold" />,
										onClick: buat,
										testId: "ba-buat",
									}
								: undefined
						}
					/>
				</div>
				<div className="k-momen-tata">
					<div className="grid min-w-0 gap-4">
						<TabModul
							tab={{
								label: "Tampilan",
								nilai: tab,
								ubah: setTab,
								pilihan: [
									{ value: "LINIMASA", label: "Linimasa" },
									{ value: "GALERI", label: "Galeri" },
									bolehTulis && { value: "SAYA", label: "Postinganku" },
								],
							}}
						/>
						{tab === "GALERI" && (
							<SearchFilterBar
								ariaLabel="Cari postingan"
								placeholder="Cari cerita, nama, atau gedung"
								value={kata}
								onValueChange={setKata}
							/>
						)}
						{pengawas && (
							// biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain
							<div className="k-saring" role="group" aria-label="Penulis">
								{[["", "Semua penulis"], ...entri(NAMA_JENIS)].map(
									([nilai, label]) => (
										<button
											key={nilai}
											type="button"
											className="rs-text-chip"
											aria-pressed={jenis === nilai}
											onClick={() => setJenis(nilai)}
										>
											{label}
										</button>
									),
								)}
							</div>
						)}
						{/** biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain */}
						<div className="k-saring" role="group" aria-label="Topik">
							{[{ value: "", label: "Semua" }, ...TOPIK].map((t) => (
								<button
									key={t.value}
									type="button"
									className="rs-text-chip"
									aria-pressed={topik === t.value}
									onClick={() => setTopik(t.value)}
								>
									{t.label}
								</button>
							))}
						</div>
						{isi}
					</div>
					{teramai.length > 0 && (
						<aside className="k-momen-sisi">
							<Card className="grid gap-3">
								<h2 className="rs-text-item">Paling ramai pekan ini</h2>
								<ul className="k-teramai">
									{teramai.map((b) => (
										<li key={b.id}>
											<button type="button" onClick={() => buka(b.id)}>
												{b.foto[0] ? (
													<img src={b.foto[0].url} alt="" />
												) : (
													<span className="k-galeri-kata" aria-hidden="true">
														“ ”
													</span>
												)}
												<span className="min-w-0">
													<span className="rs-text-support k-dua-baris">
														{b.teks || `Foto ${b.penulis}`}
													</span>
													<span className="rs-text-meta text-[var(--rs-ink-muted)]">
														{`${b.suka.length} suka · ${b.komentar.length} komentar`}
													</span>
												</span>
											</button>
										</li>
									))}
								</ul>
							</Card>
						</aside>
					)}
				</div>
			</div>
			{pilihan.id &&
				(terpilih ? (
					<div className="k-momen-halaman">
						<button
							type="button"
							className="k-kembali-lebar rs-text-action"
							onClick={pilihan.tutup}
						>
							<CaretLeft size={18} weight="bold" />
							Semua postingan
						</button>
						<div className="k-momen-tata k-momen-satu">
							{kartu(terpilih, true)}
							<Card className="grid gap-4">
								<h2 className="rs-text-item">
									{terpilih.komentar.length
										? `${terpilih.komentar.length} komentar`
										: "Komentar"}
								</h2>
								<DaftarKomentar
									b={terpilih}
									onHapus={tanyaKomentar(terpilih)}
								/>
								{terpilih.bolehTanggapi && (
									<TulisKomentar b={terpilih} teks={teks} setTeks={setTeks} />
								)}
							</Card>
						</div>
					</div>
				) : (
					<IsiCadangan
						query={query}
						art={ART}
						tutup={pilihan.tutup}
						judul="inDorm"
					/>
				))}
			{bolehTulis && !pilihan.id && (
				<TombolMelayang
					panel={panel}
					label="Posting"
					icon={<Plus size={20} weight="bold" />}
					onClick={buat}
				/>
			)}
			<LembarKomentar
				b={diLembar}
				open={lembar.jenis === "KOMENTAR" && Boolean(diLembar)}
				onOpenChange={(v) => !v && setLembar((x) => ({ ...x, jenis: null }))}
				onHapus={(k) => diLembar && tanyaKomentar(diLembar)(k)}
			/>
			<LembarPenyuka
				b={diLembar}
				open={lembar.jenis === "SUKA" && Boolean(diLembar)}
				onOpenChange={(v) => !v && setLembar((x) => ({ ...x, jenis: null }))}
			/>
			<FormulirMomen
				open={formulir.buka}
				lama={formulir.lama}
				onOpenChange={(v) => setFormulir((x) => ({ ...x, buka: v }))}
				onSelesai={(ubahan) => {
					if (ubahan) return;
					setTab("LINIMASA");
					setTopik("");
					window.scrollTo({ top: 0, behavior: "smooth" });
				}}
			/>
			<Dialog
				open={hapus.buka}
				onOpenChange={(v) => setHapus((x) => ({ ...x, buka: v }))}
				title={hapus.k ? "Hapus komentar ini?" : "Hapus postingan ini?"}
				description={
					hapus.k
						? "Komentarnya hilang untuk semua orang."
						: "Foto, suka, dan komentarnya ikut hilang. Nggak bisa dibalikin, ya."
				}
				confirmLabel="Hapus"
				confirmTone="danger"
				confirmLoading={hapusMomen.tunggu || hapusKomentar.tunggu}
				onConfirm={jalankanHapus}
			/>
		</>
	);
}

export function HalamanInDorm() {
	return (
		<HalamanLapor title="inDorm">
			<BeritaAcara />
		</HalamanLapor>
	);
}
