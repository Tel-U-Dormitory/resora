"use client";

import { ArrowRight, PencilSimple, Plus } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { DateField } from "@resora/ui/components/date-time-field";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { TextField } from "@resora/ui/components/field";
import { ProgressBar } from "@resora/ui/components/gauge";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import { StatusDot } from "@resora/ui/components/status-dot";
import * as React from "react";
import { PILIHAN_GEDUNG, useAksi } from "@/components/pola/lapor";
import { PERIODE, tanggalPendek } from "@/features/clean-dorm/bagian";
import { GEDUNG } from "@/lib/gedung";
import { geserHari, tanggalWib } from "@/lib/tanggal";
import { trpc } from "@/utils/trpc";

/** Periode dan kemajuan tiap gedung; mengetuk gedung membuka peta kamarnya. */
export function DaftarPeriode({ query, onUbah, onBuat, onGedung }) {
	if (query.isLoading) return <Skeleton className="h-28" />;
	if (query.isError)
		return (
			<ErrorState onRetry={() => query.refetch()} retrying={query.isFetching} />
		);
	if (!query.data.length)
		return (
			<EmptyState
				art="/assets/tile-jadwal.svg"
				title="Belum ada periode"
				description="Buka periodenya dulu, biar SR bisa mulai ketuk pintu."
				action={
					<Button
						variant="primary"
						leadingIcon={<Plus size={18} weight="bold" />}
						onClick={onBuat}
					>
						Buka periode
					</Button>
				}
			/>
		);
	return (
		<div className="k-kisi">
			{query.data.map((p) => {
				const total = p.kemajuan.reduce((n, g) => n + g.jumlah, 0),
					sudah = p.kemajuan.reduce((n, g) => n + g.terkirim, 0);
				return (
					<Card
						key={p.id}
						as="article"
						className="k-rekap-kartu"
						data-testid="kmr-periode"
					>
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0">
								<span className="rs-text-meta">
									<StatusDot {...PERIODE[p.status]} />
								</span>
								<h2 className="rs-text-card-title">{p.nama}</h2>
								<p className="rs-text-meta text-[var(--rs-ink-muted)]">
									{`${tanggalPendek(p.mulai)} – ${tanggalPendek(p.selesai)} · dibuka ${p.oleh}`}
								</p>
							</div>
							{p.status !== "SELESAI" && (
								<Button
									variant="secondary"
									size="sm"
									leadingIcon={<PencilSimple size={16} weight="bold" />}
									aria-label={`Ubah ${p.nama}`}
									onClick={() => onUbah(p)}
								>
									Ubah
								</Button>
							)}
						</div>
						{p.status === "NANTI" ? (
							<p className="rs-text-support">
								{p.kemajuan.map((g) => g.nama).join(", ")}
							</p>
						) : (
							<>
								<p className="rs-text-support">
									{`${sudah} dari ${total} kamar terkirim`}
								</p>
								<ul className="k-kemajuan">
									{p.kemajuan.map((g) => (
										<li key={g.gedung}>
											<button
												type="button"
												aria-label={`${g.nama}, ${g.terkirim} dari ${g.jumlah} kamar terkirim. Buka peta kamar`}
												onClick={() => onGedung(g.gedung, p.id)}
											>
												<span className="rs-text-item">{g.nama}</span>
												<ProgressBar
													ariaLabel={`Kemajuan ${g.nama}`}
													value={(100 * g.terkirim) / g.jumlah}
												/>
												<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
													{`${g.terkirim}/${g.jumlah}`}
												</span>
												<ArrowRight
													size={14}
													weight="bold"
													aria-hidden="true"
												/>
											</button>
										</li>
									))}
								</ul>
							</>
						)}
					</Card>
				);
			})}
		</div>
	);
}

export function FormulirPeriode({ open, lama, onOpenChange }) {
	const awal = () =>
		lama
			? {
					nama: lama.nama,
					mulai: lama.mulai,
					selesai: lama.selesai,
					gedung: lama.gedung,
				}
			: {
					nama: "",
					mulai: tanggalWib(),
					selesai: geserHari(tanggalWib(), 6),
					gedung: [],
				};
	const [nilai, setNilai] = React.useState(awal);
	const [salah, setSalah] = React.useState({});
	const [galat, setGalat] = React.useState(null);
	const simpan = useAksi(
		trpc.kebersihan.simpanPeriode,
		[trpc.kebersihan.periode, trpc.kebersihan.lihat, trpc.kebersihan.tugas],
		{ onGalat: setGalat },
	);
	React.useEffect(() => {
		if (!open) return;
		setNilai(awal());
		setSalah({});
		setGalat(null);
	}, [open]);
	const ubah = (kunci, isi) => {
		setNilai((n) => ({ ...n, [kunci]: isi }));
		setSalah((s) => ({ ...s, [kunci]: undefined }));
	};
	const semua = nilai.gedung.length === PILIHAN_GEDUNG.length;
	async function kirim(event) {
		event.preventDefault();
		const temuan = {};
		if (!nilai.nama.trim()) temuan.nama = "Periodenya belum punya nama, nih.";
		if (nilai.selesai < nilai.mulai)
			temuan.selesai = "Pilih tanggal setelah tanggal mulai.";
		if (!nilai.gedung.length) temuan.gedung = "Pilih minimal satu gedung.";
		setSalah(temuan);
		setGalat(null);
		if (
			!Object.keys(temuan).length &&
			(await simpan.jalan(
				{ ...nilai, nama: nilai.nama.trim(), id: lama?.id },
				lama ? "Periode diubah." : "Periode dibuka.",
			))
		)
			onOpenChange(false);
	}
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="right"
			title={lama ? "Ubah periode" : "Buka periode inspeksi"}
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						type="submit"
						form="formulir-periode"
						variant="primary"
						loading={simpan.tunggu}
						loadingLabel="Menyimpan…"
					>
						{lama ? "Simpan" : "Buka periode"}
					</Button>
				</>
			}
		>
			<form
				id="formulir-periode"
				noValidate
				onSubmit={kirim}
				className="flex flex-col gap-4"
			>
				{galat && (
					<p
						role="alert"
						className="rs-text-support text-[var(--rs-danger-ink)]"
					>
						{galat}
					</p>
				)}
				<TextField
					id="periode-nama"
					label="Nama periode"
					placeholder="Inspeksi Januari"
					autoComplete="off"
					maxLength={60}
					value={nilai.nama}
					onChange={(e) => ubah("nama", e.target.value)}
					error={salah.nama}
				/>
				<div className="k-dua-isian">
					<DateField
						label="Mulai"
						value={nilai.mulai}
						onValueChange={(v) => ubah("mulai", v)}
					/>
					<DateField
						label="Selesai"
						value={nilai.selesai}
						onValueChange={(v) => ubah("selesai", v)}
						error={salah.selesai}
					/>
				</div>
				{lama ? (
					<div className="grid gap-1">
						<p className="rs-text-label">Gedung</p>
						<p className="rs-text-support">
							{lama.gedung.map((g) => GEDUNG[g].name).join(", ")}
						</p>
						<p className="rs-text-meta text-[var(--rs-ink-muted)]">
							Gedung tidak bisa diganti setelah periode dibuat.
						</p>
					</div>
				) : (
					<div className="grid gap-2" role="group" aria-label="Gedung">
						<div className="flex min-h-11 items-center justify-between gap-3">
							<span className="rs-text-label">Gedung</span>
							<button
								type="button"
								className="k-tautan-baris rs-text-action text-[var(--rs-brand-ink)]"
								onClick={() =>
									ubah(
										"gedung",
										semua ? [] : PILIHAN_GEDUNG.map((g) => g.value),
									)
								}
							>
								{semua ? "Kosongkan" : "Pilih semua"}
							</button>
						</div>
						<div className="flex flex-wrap gap-2">
							{PILIHAN_GEDUNG.map((g) => (
								<Chip
									key={g.value}
									selected={nilai.gedung.includes(g.value)}
									aria-label={g.label}
									onSelectedChange={(pilih) =>
										ubah(
											"gedung",
											pilih
												? [...nilai.gedung, g.value]
												: nilai.gedung.filter((x) => x !== g.value),
										)
									}
								>
									{g.value}
								</Chip>
							))}
						</div>
						{salah.gedung && (
							<p
								role="alert"
								className="rs-text-meta text-[var(--rs-danger-ink)]"
							>
								{salah.gedung}
							</p>
						)}
					</div>
				)}
			</form>
		</Sheet>
	);
}

export function FormulirKamar({ open, lama, onOpenChange, onSelesai }) {
	const [nilai, setNilai] = React.useState({ nomor: "", lantai: "" });
	const [salah, setSalah] = React.useState({});
	const simpan = useAksi(trpc.kebersihan.simpanKamar, [trpc.kebersihan.lihat], {
		onGalat: (nomor) => setSalah({ nomor }),
	});
	React.useEffect(() => {
		if (!open) return;
		setNilai({
			nomor: lama?.nomor ?? "",
			lantai: lama ? String(lama.lantai) : "",
		});
		setSalah({});
	}, [open]);
	async function kirim(event) {
		event.preventDefault();
		const temuan = {};
		if (!nilai.nomor.trim()) temuan.nomor = "Isi nomor kamarnya.";
		if (!(Number(nilai.lantai) >= 1))
			temuan.lantai = "Isi lantainya, mulai dari 1.";
		setSalah(temuan);
		if (Object.keys(temuan).length) return;
		const hasil = await simpan.jalan(
			{ id: lama?.id, nomor: nilai.nomor.trim(), lantai: Number(nilai.lantai) },
			lama ? "Kamar diubah." : "Kamar ditambahkan.",
		);
		if (!hasil) return;
		onOpenChange(false);
		onSelesai(hasil.id);
	}
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="compact"
			title={lama ? `Ubah kamar ${lama.nomor}` : "Tambah kamar"}
			footer={
				<>
					<Button variant="secondary" onClick={() => onOpenChange(false)}>
						Batal
					</Button>
					<Button
						type="submit"
						form="formulir-kamar"
						variant="primary"
						loading={simpan.tunggu}
						loadingLabel="Menyimpan…"
					>
						{lama ? "Simpan" : "Tambah"}
					</Button>
				</>
			}
		>
			<form
				id="formulir-kamar"
				noValidate
				onSubmit={kirim}
				className="flex flex-col gap-4"
			>
				<TextField
					id="kamar-nomor"
					label="Nomor kamar"
					inputMode="numeric"
					autoComplete="off"
					maxLength={4}
					value={nilai.nomor}
					error={salah.nomor}
					onChange={(e) => {
						const nomor = e.target.value.replace(/\D/g, "");
						// Lantai biasanya angka di depan dua angka terakhir.
						setNilai((n) => ({
							nomor,
							lantai: nomor.length >= 3 ? nomor.slice(0, -2) : n.lantai,
						}));
						setSalah({});
					}}
				/>
				<TextField
					id="kamar-lantai"
					label="Lantai"
					inputMode="numeric"
					autoComplete="off"
					maxLength={2}
					value={nilai.lantai}
					onChange={(e) =>
						setNilai((n) => ({
							...n,
							lantai: e.target.value.replace(/\D/g, ""),
						}))
					}
					error={salah.lantai}
				/>
			</form>
		</Sheet>
	);
}
