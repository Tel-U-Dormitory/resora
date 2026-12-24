"use client";

import { Button } from "@resora/ui/components/button";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { Sheet } from "@resora/ui/components/sheet";
import { useKembali } from "@resora/ui/hooks/use-kembali";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import {
	TautanKabar,
	TeksBertaut,
	waktuPenuh,
} from "@/components/pola/kabar-teks";
import type { KabarTerbit, Kanal } from "@/features/broadcast/kanal";
import { adminErrorMessage } from "@/lib/admin-errors";
import { trpc } from "@/utils/trpc";

interface Isian {
	judul: string;
	isi: string;
	tautan: string;
	hari: number;
}
type Salah = Partial<Record<"judul" | "isi" | "tautan", string>>;

const HARI = 86_400_000;

const PILIHAN = [1, 2, 3, 4, 5, 6, 7];

const MAKS = { judul: 150, isi: 5000 };

const hariBerlaku = (p: KabarTerbit) =>
	Math.min(
		7,
		Math.max(
			1,
			Math.round((Date.parse(p.expiresAt) - Date.parse(p.publishedAt)) / HARI),
		),
	);

function periksa({
	judul,
	isi,
	tautan,
}: Pick<Isian, "judul" | "isi" | "tautan">) {
	const salah: Salah = {};
	if (!judul.trim()) salah.judul = "Judulnya belum ada, nih.";
	if (!isi.trim()) salah.isi = "Isinya masih kosong, nih.";
	if (tautan.trim() && !/^(https?:\/\/\S+|\/\S*)$/.test(tautan.trim()))
		salah.tautan = "Awali dengan https:// atau / untuk halaman RESORA.";
	return salah;
}

/** Dua langkah: isi, lalu pratinjau seperti yang dilihat pembaca. `lama` diisi saat mengubah. */
export function FormulirKabar({
	kanal,
	open,
	onOpenChange,
	lama,
	onSelesai,
}: {
	kanal: Kanal;
	open: boolean;
	onOpenChange: (buka: boolean) => void;
	lama: KabarTerbit | null;
	onSelesai: (id: string) => void;
}) {
	const awal = (): Isian => ({
		judul: lama?.title ?? "",
		isi: lama?.content ?? "",
		tautan: lama?.linkUrl ?? "",
		hari: lama ? hariBerlaku(lama) : 3,
	});
	const [nilai, setNilai] = React.useState(awal);
	const [salah, setSalah] = React.useState<Salah>({});
	const [pratinjau, setPratinjau] = React.useState(false);
	const [galat, setGalat] = React.useState<string | null>(null);
	const formulir = React.useRef<HTMLFormElement>(null);
	const queryClient = useQueryClient();
	const terbitBaru = useMutation(trpc.broadcast.create.mutationOptions());
	const simpanUbahan = useMutation(trpc.broadcast.update.mutationOptions());
	const menyimpan = terbitBaru.isPending || simpanUbahan.isPending;
	React.useEffect(() => {
		if (!open) return;
		setNilai(awal());
		setSalah({});
		setPratinjau(false);
		setGalat(null);
	}, [open]);
	useKembali(open && pratinjau, () => setPratinjau(false));
	const ubah =
		(kunci: keyof Salah) => (event: { target: { value: string } }) => {
			setNilai({ ...nilai, [kunci]: event.target.value });
			setSalah({ ...salah, [kunci]: undefined });
		};
	const terbit = lama ? Date.parse(lama.publishedAt) : Date.now();
	const berakhir = new Date(terbit + nilai.hari * HARI);
	function lihat(event: React.FormEvent) {
		event.preventDefault();
		const temuan = periksa(nilai);
		setSalah(temuan);
		const pertama = Object.keys(temuan)[0];
		if (pertama)
			formulir.current
				?.querySelector<HTMLElement>(`#kabar-${pertama}`)
				?.focus();
		else setPratinjau(true);
	}
	async function terbitkan() {
		setGalat(null);
		try {
			const isi = {
				title: nilai.judul.trim(),
				content: nilai.isi.trim(),
				linkUrl: nilai.tautan.trim() || null,
				hari: nilai.hari,
			};
			const hasil = lama
				? await simpanUbahan.mutateAsync({ id: lama.id, ...isi })
				: await terbitBaru.mutateAsync({ jenis: kanal.jenis, ...isi });
			await queryClient.invalidateQueries({
				queryKey: trpc.broadcast.list.queryKey(),
			});
			onOpenChange(false);
			onSelesai(hasil.id);
		} catch (err) {
			setGalat(adminErrorMessage(err));
		}
	}
	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="right"
			title={
				pratinjau ? "Pratinjau" : lama ? `Ubah ${kanal.sebut}` : kanal.buat
			}
			description={
				pratinjau ? `Begini tampilannya bagi ${kanal.penerima}.` : undefined
			}
			footer={
				pratinjau ? (
					<>
						<Button
							key="ubah"
							variant="secondary"
							disabled={menyimpan}
							onClick={() => setPratinjau(false)}
						>
							Ubah lagi
						</Button>
						<Button
							key="kirim"
							variant="primary"
							loading={menyimpan}
							loadingLabel="Menyimpan…"
							onClick={terbitkan}
						>
							{lama ? "Simpan" : kanal.kirim}
						</Button>
					</>
				) : (
					<>
						<Button
							key="batal"
							variant="secondary"
							onClick={() => onOpenChange(false)}
						>
							Batal
						</Button>
						<Button
							key="lihat"
							type="submit"
							form="formulir-kabar"
							variant="primary"
						>
							Pratinjau
						</Button>
					</>
				)
			}
		>
			{pratinjau ? (
				<div className="flex flex-col gap-4">
					<article className="k-kaca k-pratinjau">
						<h3 className="rs-text-card-title k-isi-judul">
							{nilai.judul.trim()}
						</h3>
						<p className="rs-text-body k-isi-teks">
							<TeksBertaut>{nilai.isi.trim()}</TeksBertaut>
						</p>
						{nilai.tautan.trim() && (
							<TautanKabar tautan={nilai.tautan.trim()} mati />
						)}
					</article>
					<p className="rs-text-meta text-[var(--rs-ink-muted)]">
						{`Tampil sampai ${waktuPenuh(berakhir)}. Setelah itu pindah ke Riwayat.`}
					</p>
					{galat && (
						<p
							role="alert"
							className="rs-text-support text-[var(--rs-danger-ink)]"
						>
							{galat}
						</p>
					)}
				</div>
			) : (
				<form
					id="formulir-kabar"
					ref={formulir}
					noValidate
					onSubmit={lihat}
					className="flex flex-col gap-4"
				>
					<TextField
						id="kabar-judul"
						label="Judul"
						maxLength={MAKS.judul}
						value={nilai.judul}
						onChange={ubah("judul")}
						error={salah.judul}
					/>
					<TextAreaField
						id="kabar-isi"
						label="Isi"
						rows={7}
						maxLength={MAKS.isi}
						value={nilai.isi}
						onChange={ubah("isi")}
						error={salah.isi}
						counter={
							nilai.isi.length > MAKS.isi * 0.8
								? `${nilai.isi.length}/${MAKS.isi}`
								: undefined
						}
					/>
					<TextField
						id="kabar-tautan"
						label="Tautan (opsional)"
						inputMode="url"
						autoCapitalize="none"
						placeholder="https://…"
						value={nilai.tautan}
						onChange={ubah("tautan")}
						error={salah.tautan}
					/>
					<fieldset className="k-hari">
						<legend className="rs-text-label">
							{lama
								? "Berlaku berapa hari sejak terbit"
								: "Berlaku berapa hari"}
						</legend>
						<div>
							{PILIHAN.map((n) => (
								<label key={n}>
									<input
										type="radio"
										name="hari"
										value={n}
										checked={nilai.hari === n}
										disabled={terbit + n * HARI <= Date.now()}
										onChange={() => setNilai({ ...nilai, hari: n })}
									/>
									<span>{n}</span>
								</label>
							))}
						</div>
						<p
							className="rs-text-meta text-[var(--rs-ink-muted)]"
							aria-live="polite"
						>
							{`Sampai ${waktuPenuh(berakhir)}`}
						</p>
					</fieldset>
				</form>
			)}
		</Sheet>
	);
}
