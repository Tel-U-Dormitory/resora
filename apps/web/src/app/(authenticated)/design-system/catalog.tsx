"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Textarea } from "@resora/ui/components/textarea";
import {
	CalendarDays,
	ClipboardList,
	Filter,
	Hourglass,
	Inbox,
	Pencil,
	Plus,
	Search,
	ShieldAlert,
	Trash2,
	UserCheck,
	Users,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { ChipTabs } from "@/components/native/chip-tabs";
import {
	DetailList,
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	Segmented,
	StatusDot,
	type Tone,
} from "@/components/native/list";
import { AppBarMenu, Fab, Page, PageBanner } from "@/components/native/page";
import { StatCard } from "@/components/native/stat";
import { Avatar } from "@/components/ui/avatar";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const colors = [
	["primary", "Aksi utama"],
	["primary-tint", "Latar aktif"],
	["accent", "Aksen"],
	["canvas", "Kanvas"],
	["surface", "Permukaan"],
	["surface-subtle", "Permukaan lembut"],
	["border", "Garis"],
	["success-fill", "Sukses"],
	["warning-fill", "Peringatan"],
	["danger-fill", "Bahaya"],
	["info-fill", "Info"],
] as const;

// Size / line-height: phone (<1200px) · desktop (>=1200px).
const typeRoles = [
	["text-display", "32/40 · 30/38 · 700", "Halo, Senior Resident"],
	["text-headline", "24/32 · 24/32 · 700", "Kegiatan"],
	["text-title", "20/28 · 18/26 · 600", "Detail laporan"],
	["text-subtitle", "16/24 · 14/20 · 600", "Apel Kesiapan Minggu Tenang"],
	["text-body", "16/24 · 14/20 · 400", "Teks utama dan isi formulir."],
	["text-support", "14/20 · 13/18 · 400", "5 Des 2026 · 19.00–21.00 WIB"],
	["text-label", "14/20 · 13/18 · 600", "Label bagian, chip, segmen"],
	["text-caption", "12/16 · 12/16 · 600", "Beranda"],
	["text-action", "15/20 · 14/20 · 600", "Simpan laporan"],
	["text-metric", "28/36 · 24/32 · 700", "104,55"],
] as const;

const buttonVariants: ButtonVariant[] = [
	"primary",
	"tonal",
	"outline",
	"ghost",
	"danger",
	"link",
];

const tones: Tone[] = [
	"primary",
	"accent",
	"success",
	"warning",
	"danger",
	"info",
];

function Section({
	id,
	title,
	note,
	children,
}: {
	id: string;
	title: string;
	note?: string;
	children: ReactNode;
}) {
	return (
		<section aria-labelledby={id} className="flex flex-col gap-3">
			<SectionLabel id={id}>{title}</SectionLabel>
			{note && <p className="px-1 text-support text-text-secondary">{note}</p>}
			{children}
		</section>
	);
}

export function DesignSystemCatalog() {
	const [view, setView] = useState<"foundation" | "components" | "patterns">(
		"foundation",
	);
	const [chip, setChip] = useState("Semua");
	const [sheet, setSheet] = useState(false);
	const [tab, setTab] = useState<"list" | "recap" | "manage">("list");

	return (
		<Page
			title="Design System"
			subtitle="RESORA v2 · mobile-native"
			menu={[
				{
					label: "Contoh aksi menu",
					icon: <Pencil aria-hidden="true" />,
					onClick: () => toast("Aksi tambahan masuk menu ⋮."),
				},
			]}
			toolbar={
				<Segmented
					label="Bagian katalog"
					value={view}
					onChange={setView}
					options={[
						{ value: "foundation", label: "Fondasi" },
						{ value: "components", label: "Komponen" },
						{ value: "patterns", label: "Pola" },
					]}
				/>
			}
			fab={
				<Fab
					icon={<Plus aria-hidden="true" />}
					label="Contoh FAB"
					onClick={() => toast.success("FAB: satu aksi utama per layar.")}
				/>
			}
		>
			{view === "foundation" && (
				<>
					<Section
						id="ds-color"
						title="Warna"
						note="Token semantik; fitur tidak memakai hex."
					>
						<ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
							{colors.map(([token, label]) => (
								<li
									key={token}
									className="overflow-hidden rounded-2xl bg-surface shadow-[var(--elevation-card)]"
								>
									<span
										className="block h-14 border-border border-b"
										style={{ background: `var(--${token})` }}
									/>
									<span className="block px-3 py-2">
										<span className="block text-foreground text-label">
											{label}
										</span>
										<code className="text-caption text-text-secondary">
											--{token}
										</code>
									</span>
								</li>
							))}
						</ul>
					</Section>

					<Section
						id="ds-type"
						title="Tipografi"
						note="Plus Jakarta Sans · ukuran ponsel mengikuti konvensi aplikasi native, desktop lebih padat."
					>
						<ListGroup label="Skala tipe">
							{typeRoles.map(([cls, spec, sample]) => (
								<li key={cls} className="n-row-item">
									<div className="n-row flex-wrap">
										<span className={`${cls} min-w-0 flex-1 text-foreground`}>
											{sample}
										</span>
										<span className="text-caption text-text-secondary">
											{cls} · {spec}
										</span>
									</div>
								</li>
							))}
						</ListGroup>
					</Section>

					<Section id="ds-shape" title="Radius dan elevasi">
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
							{[
								["Field / tile", "rounded-xl", "12"],
								["Kartu / grup", "rounded-2xl", "16"],
								["Dialog / sheet", "rounded-3xl", "24"],
								["Tombol / chip", "rounded-full", "pill"],
							].map(([label, cls, value]) => (
								<div
									key={label}
									className={`${cls} flex h-24 flex-col justify-end bg-surface p-3 shadow-[var(--elevation-card)]`}
								>
									<span className="text-foreground text-label">{label}</span>
									<span className="text-caption text-text-secondary">
										{value}
									</span>
								</div>
							))}
						</div>
					</Section>
				</>
			)}

			{view === "components" && (
				<>
					<Section
						id="ds-button"
						title="Tombol"
						note="Pill. Tinggi 32 / 40 / 48. Satu primary per area."
					>
						<Card>
							<CardContent className="flex flex-col gap-4">
								{(["sm", "md", "lg"] as const).map((size) => (
									<div key={size} className="flex flex-wrap items-center gap-2">
										{buttonVariants.map((variant) => (
											<Button key={variant} variant={variant} size={size}>
												{variant}
											</Button>
										))}
									</div>
								))}
								<div className="flex flex-wrap items-center gap-2">
									<Button loading>Menyimpan…</Button>
									<Button disabled>Nonaktif</Button>
									<Button
										variant="outline"
										leftIcon={<Filter className="size-4" />}
									>
										Filter
									</Button>
								</div>
							</CardContent>
						</Card>
					</Section>

					<Section
						id="ds-chip"
						title="Filter pilihan tunggal"
						note="Memakai komponen tab yang sama; baris yang panjang bisa digeser ke samping."
					>
						<ChipTabs
							label="Jenis"
							value={chip}
							onValueChange={setChip}
							options={[
								"Semua",
								"Merokok",
								"Mabuk",
								"Pulang malam",
								"Lainnya",
							].map((label) => ({ value: label, label }))}
						/>
					</Section>

					<Section
						id="ds-tabs"
						title="Tab"
						note="Satu gaya tab untuk semua modul (shadcn/ui): track abu muda, tab aktif merah bertulisan putih yang bergeser. Pakai Segmented atau ChipTabs untuk tampilan setara dan filter pilihan tunggal; NavTabs untuk tautan antar halaman."
					>
						<Segmented
							label="Contoh tab"
							value={tab}
							onChange={setTab}
							options={[
								{ value: "list", label: "Daftar" },
								{ value: "recap", label: "Rekap" },
								{ value: "manage", label: "Kelola" },
							]}
						/>
					</Section>

					<Section
						id="ds-menu"
						title="Menu ⋮"
						note="App bar: maksimal satu ikon aksi; aksi tambahan masuk ⋮ (prop menu pada Page). Baris dengan beberapa aksi memakai AppBarMenu di trailing."
					>
						<ListGroup label="Contoh menu baris">
							<ListRow
								leading={<ClipboardList />}
								tone="accent"
								title="Divisi Acara"
								supporting="4 anggota"
								trailing={
									<AppBarMenu
										label="Aksi Divisi Acara"
										items={[
											{
												label: "Ubah nama",
												icon: <Pencil aria-hidden="true" />,
												onClick: () => toast("Ubah nama"),
											},
											{
												label: "Hapus",
												icon: <Trash2 aria-hidden="true" />,
												danger: true,
												disabled: true,
											},
										]}
									/>
								}
							/>
						</ListGroup>
					</Section>

					<Section
						id="ds-stat"
						title="Statistik"
						note="StatCard dalam n-stat-grid. Ponsel: ringkas (ikon di samping angka); desktop: 4 kolom."
					>
						<div className="n-stat-grid">
							<StatCard
								tone="primary"
								icon={<Users />}
								label="Total tercatat"
								value={32}
							/>
							<StatCard
								tone="success"
								icon={<UserCheck />}
								label="Aktif"
								value={28}
							/>
							<StatCard
								tone="warning"
								icon={<Hourglass />}
								label="Menunggu review"
								value={3}
							/>
							<StatCard
								tone="danger"
								icon={<ShieldAlert />}
								label="Pelanggaran"
								value={1}
							/>
						</div>
					</Section>

					<Section
						id="ds-panel"
						title="Panel dan kartu"
						note="Tidak ada kartu di dalam kartu di ponsel. Pakai n-panel untuk wadah tabel/konten: datar di ponsel, kartu mulai tablet. Card yang berisi kartu lain otomatis dibuat datar di ponsel."
					>
						<div className="n-panel">
							<p className="text-body text-foreground">Isi panel</p>
							<ListGroup label="Contoh isi panel">
								<ListRow
									title="Baris pertama"
									supporting="Jadi kartu sendiri di ponsel"
								/>
								<ListRow
									title="Baris kedua"
									supporting="Rincian disembunyikan di sheet"
									chevron
									onClick={() => setSheet(true)}
								/>
							</ListGroup>
						</div>
					</Section>

					<Section
						id="ds-list"
						title="Daftar"
						note="Pola utama untuk koleksi; seluruh baris bisa diketuk."
					>
						<ListGroup label="Contoh daftar">
							<ListRow
								leading={<CalendarDays />}
								tone="primary"
								title="Apel Kesiapan Pengawasan Minggu Tenang"
								supporting="5 Des 2026 · 19.00–21.00 WIB"
								trailing={<StatusDot tone="success">Berlangsung</StatusDot>}
								onClick={() => setSheet(true)}
								chevron
							/>
							<ListRow
								leading={<ClipboardList />}
								tone="warning"
								overline="Penilaian"
								title="Penilaian Sesama SR — Triwulan II"
								supporting="103 SR belum dinilai · tutup 4 hari lagi"
								chevron
								onClick={() => setSheet(true)}
							/>
							<ListRow
								leading={<ShieldAlert />}
								tone="danger"
								title="Chandra Wijaya"
								supporting="Gaduh · Gedung 6 · 1 Des 2026"
								meta="3× tercatat"
								chevron
								onClick={() => setSheet(true)}
							/>
							<ListRow
								leading={<Inbox />}
								title="Notifikasi pengumuman"
								pressed
								onClick={() => undefined}
							/>
						</ListGroup>
					</Section>

					<Section id="ds-status" title="Status dan avatar">
						<Card>
							<CardContent className="flex flex-wrap items-center gap-4">
								{tones.map((tone) => (
									<StatusDot key={tone} tone={tone}>
										{tone}
									</StatusDot>
								))}
								<Avatar name="Uji SR HCO" />
							</CardContent>
						</Card>
					</Section>

					<Section id="ds-field" title="Field">
						<Card>
							<CardContent className="flex flex-col gap-4">
								<div className="flex flex-col gap-1.5">
									<Label htmlFor="ds-name">Nama mahasiswa</Label>
									<Input id="ds-name" placeholder="Contoh: Chandra Wijaya" />
								</div>
								<div className="flex flex-col gap-1.5">
									<Label htmlFor="ds-nim">NIM</Label>
									<Input
										id="ds-nim"
										aria-invalid
										aria-describedby="ds-nim-error"
										defaultValue="12"
									/>
									<p id="ds-nim-error" className="text-danger text-support">
										NIM terdiri dari 10 digit.
									</p>
								</div>
								<div className="flex flex-col gap-1.5">
									<Label htmlFor="ds-note">Kronologi</Label>
									<Textarea
										id="ds-note"
										placeholder="Ceritakan kejadian singkat"
									/>
								</div>
							</CardContent>
						</Card>
					</Section>

					<Section id="ds-feedback" title="Umpan balik">
						<PageBanner tone="info">
							Data terakhir diperbarui 5 menit lalu.
						</PageBanner>
						<div className="flex flex-wrap gap-2">
							<Button
								variant="tonal"
								onClick={() => toast.success("Laporan tersimpan.")}
							>
								Toast sukses
							</Button>
							<Button
								variant="outline"
								onClick={() => toast.error("Gagal menyimpan. Coba lagi.")}
							>
								Toast gagal
							</Button>
							<Button variant="outline" onClick={() => setSheet(true)}>
								Buka bottom sheet
							</Button>
						</div>
					</Section>

					<Section id="ds-states" title="Kosong dan memuat">
						<div className="grid gap-3 md:grid-cols-2">
							<ListMessage
								icon={<Search />}
								title="Tidak ada laporan cocok"
								description="Ubah kata kunci atau hapus filter."
								action={
									<Button variant="tonal" size="sm">
										Hapus filter
									</Button>
								}
							/>
							<ListSkeleton rows={3} />
						</div>
					</Section>
				</>
			)}

			{view === "patterns" && (
				<Section
					id="ds-templates"
					title="Templat layar"
					note="Setiap layar memakai salah satu templat ini (docs/design/design-system-v2.md §3)."
				>
					<ListGroup label="Templat layar">
						{[
							[
								"Beranda",
								"Sapaan → perlu tindakan → statistik → jadwal → pengumuman → grafik",
							],
							[
								"Daftar",
								"App bar + cari → chip → grup daftar → muat lagi → FAB",
							],
							[
								"Detail",
								"Kembali → ringkasan + aksi utama → detail → seksi terkait",
							],
							[
								"Tugas",
								"Tanpa dock → field bertahap → bar simpan menempel bawah",
							],
							[
								"Analitik",
								"Segmen periode → statistik → grafik → tabel jadi kartu",
							],
							[
								"Pilihan / filter",
								"Bottom sheet di ponsel, dialog/panel di desktop",
							],
						].map(([title, supporting]) => (
							<ListRow key={title} title={title} supporting={supporting} />
						))}
					</ListGroup>
				</Section>
			)}

			<BottomSheet
				open={sheet}
				onOpenChange={setSheet}
				title="Detail laporan"
				footer={
					<Button fullWidth size="lg" onClick={() => setSheet(false)}>
						Tutup
					</Button>
				}
			>
				<DetailList
					items={[
						{ label: "Nama", value: "Chandra Wijaya" },
						{ label: "Jenis", value: "Gaduh" },
						{ label: "Gedung", value: "Gedung 6" },
						{
							label: "Status",
							value: <StatusDot tone="success">Aktif</StatusDot>,
						},
					]}
				/>
			</BottomSheet>
		</Page>
	);
}
