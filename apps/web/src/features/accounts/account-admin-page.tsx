"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	ArrowsClockwise,
	Buildings,
	CalendarCheck,
	EnvelopeSimple,
	IdentificationCard,
	KeyReturn,
	PencilSimpleLine,
	Plus,
	ShieldCheck,
	UploadSimple,
	UserCircle,
	UserMinus,
	UsersThree,
} from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Chip } from "@resora/ui/components/chip";
import { Dialog } from "@resora/ui/components/dialog";
import { SelectField } from "@resora/ui/components/field";
import { ModuleHeader } from "@resora/ui/components/module-header";
import { Sheet } from "@resora/ui/components/sheet";
import type { StatusDotProps } from "@resora/ui/components/status-dot";
import { StatusDot } from "@resora/ui/components/status-dot";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { DaftarModul } from "@/components/pola/daftar-modul";
import { DaftarData, masa } from "@/components/pola/data-profil";
import { DuaPanel, usePilihan } from "@/components/pola/dua-panel";
import type { DaftarAksiIsi } from "@/components/pola/isi-modul";
import { IsiModul } from "@/components/pola/isi-modul";
import { Bagian, IsiCadangan } from "@/components/pola/lapor";
import type { PilihanTab } from "@/components/pola/tab-ikon";
import { TabIkon, useArah } from "@/components/pola/tab-ikon";
import { TombolMelayang } from "@/components/pola/tombol-melayang";
import { AccountFormSheet } from "@/features/accounts/account-form";
import { CredentialDialog } from "@/features/accounts/credential-dialog";
import { CsvImportSheet } from "@/features/accounts/csv-import";
import { DitmawaSheet } from "@/features/accounts/ditmawa-panel";
import { PeriodsPanel } from "@/features/accounts/periods-panel";
import { PermissionsSheet } from "@/features/accounts/permissions-sheet";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import type { AccountRow } from "./account-form";
import type { Credential } from "./credential-dialog";

const DASAR = "/admin/akun";

const ART = "/assets/tile-kunci.svg";

type Tab = "akun" | "periode";

const TAB: PilihanTab<Tab>[] = [
	{ id: "akun", label: "Akun", Ikon: UserCircle },
	{ id: "periode", label: "Periode menjabat", Ikon: CalendarCheck },
];

const ikon = (Ikon: Icon) => <Ikon size={18} weight="bold" />;

type JenisAkun = "SR" | "DT" | "DITMAWA";

const JENIS: Record<JenisAkun, string> = {
	SR: "Senior Resident",
	DT: "Dorm Team",
	DITMAWA: "Ditmawa",
};

type Keadaan = Pick<StatusDotProps, "tone" | "label">;

const MASA_JABATAN: Record<AccountRow["tenureStatus"], Keadaan> = {
	ACTIVE: { tone: "success", label: "Aktif" },
	UNASSIGNED: { tone: "warning", label: "Belum punya periode menjabat" },
	SCHEDULED: { tone: "info", label: "Periodenya belum mulai" },
	EXPIRED: { tone: "warning", label: "Periodenya sudah berakhir" },
};

const keadaan = (a: AccountRow): Keadaan =>
	!a.isActive
		? { tone: "neutral", label: "Nonaktif" }
		: a.actor !== "SR"
			? { tone: "success", label: "Aktif" }
			: MASA_JABATAN[a.tenureStatus];

/** Data satu akun dan aksi pengelolanya. */
function IsiAkun({
	userId,
	aksi,
	onNama,
	tutup,
}: {
	userId: string;
	aksi: (akun: AccountRow) => DaftarAksiIsi;
	onNama?: (nama: string) => void;
	tutup: () => void;
}) {
	const query = useQuery({
		...trpc.identity.account.queryOptions({ userId }),
		retry: false,
	});
	const hak = useQuery({
		...trpc.identity.accountPermissions.queryOptions({ userId }),
		retry: false,
	});
	const a = query.data;
	React.useEffect(() => {
		if (a) onNama?.(a.name);
	}, [a?.name]);
	if (!a)
		return (
			<IsiCadangan query={query} art={ART} tutup={tutup} judul="daftar akun" />
		);
	const tambahan = (hak.data?.permissions ?? []).filter((p) => p.explicit);
	return (
		<IsiModul
			testId="akun-isi"
			status={<StatusDot {...keadaan(a)} />}
			judul={a.name}
			gambar={<Avatar name={a.name} foto={a.foto} className="size-16" />}
			meta={[
				a.actor === "SR"
					? (a.position ?? a.positionCode)
					: JENIS[a.actor as JenisAkun],
				a.department ?? a.departmentCode,
				a.isSuperadmin && "Superadmin",
			]
				.filter(Boolean)
				.join(" · ")}
			aksi={aksi(a)}
		>
			<DaftarData
				className="k-data-rapat"
				data={[
					{
						label: a.actor === "DITMAWA" ? "Username" : "NIM",
						nilai: a.nim,
						Ikon: IdentificationCard,
					},
					{ label: "Email", nilai: a.email, Ikon: EnvelopeSimple },
					{
						label: "Departemen",
						nilai: a.department ?? a.departmentCode,
						Ikon: UsersThree,
					},
					{
						label: "Gedung",
						nilai: a.building || (a.actor !== "DITMAWA" && "Belum ditentukan"),
						Ikon: Buildings,
					},
				]}
			/>
			{a.actor === "SR" && (
				<Bagian judul="Periode menjabat">
					{a.periods.length ? (
						<DaftarData
							data={a.periods.map((p) => ({
								label: p.name,
								nilai: masa(p),
								Ikon: CalendarCheck,
							}))}
						/>
					) : (
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							Belum ditetapkan, jadi akunnya belum bisa dipakai bertugas.
						</p>
					)}
				</Bagian>
			)}
			{a.actor === "SR" && hak.data && (
				<Bagian judul="Hak akses tambahan">
					{tambahan.length ? (
						<DaftarData
							data={tambahan.map((p) => ({
								label: p.description,
								nilai: p.label,
								Ikon: ShieldCheck,
							}))}
						/>
					) : (
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							Tidak ada. Haknya mengikuti jabatan.
						</p>
					)}
				</Bagian>
			)}
		</IsiModul>
	);
}

export function AccountAdminPage({
	onNama,
}: {
	onNama?: (nama: string) => void;
}) {
	const pilihan = usePilihan(DASAR);
	const panel = React.useRef<HTMLDivElement>(null);
	const [periodeBaru, setPeriodeBaru] = React.useState(0);
	const queryClient = useQueryClient();
	const [tabPilih, setTab] = React.useState<Tab>("akun");
	const tab = pilihan.id ? "akun" : tabPilih;
	const arah = useArah(TAB, tab);
	const [search, setSearch] = React.useState("");
	const [status, setStatus] = React.useState<"all" | "active" | "inactive">(
		"all",
	);
	const [jenis, setJenis] = React.useState<JenisAkun>("SR");
	const [page, setPage] = React.useState(1);
	const [formFor, setFormFor] = React.useState<{
		account: AccountRow | null;
	} | null>(null);
	const [csvOpen, setCsvOpen] = React.useState(false);
	const [ditmawaOpen, setDitmawaOpen] = React.useState(false);
	const [credential, setCredential] = React.useState<Credential | null>(null);
	const [permFor, setPermFor] = React.useState<AccountRow | null>(null);
	const [archiveFor, setArchiveFor] = React.useState<AccountRow | null>(null);
	const [resetFor, setResetFor] = React.useState<AccountRow | null>(null);
	const [periodFor, setPeriodFor] = React.useState<AccountRow | null>(null);
	const [periodId, setPeriodId] = React.useState("");
	const references = useQuery({
		...trpc.identity.accountReferences.queryOptions(),
		retry: false,
	});
	const periods = useQuery({
		...trpc.identity.listPeriods.queryOptions(),
		retry: false,
	});
	const list = useQuery({
		...trpc.identity.listAccounts.queryOptions({
			search,
			actor: jenis,
			isActive: status === "all" ? undefined : status === "active",
			page,
			pageSize: 20,
		}),
		retry: false,
		placeholderData: (lama) => lama,
	});
	const archive = useMutation(trpc.identity.archiveAccount.mutationOptions());
	const reset = useMutation(
		trpc.identity.resetAccountPassword.mutationOptions(),
	);
	const assign = useMutation(trpc.identity.assignPeriod.mutationOptions());
	const rows = list.data?.accounts ?? [];
	const totalPages = Math.max(1, Math.ceil((list.data?.total ?? 0) / 20));
	async function guarded(action: () => Promise<unknown>, done: string) {
		try {
			await action();
			await queryClient.invalidateQueries();
			notify.success(done);
			return true;
		} catch (err) {
			notify.error(adminErrorMessage(err));
			return false;
		}
	}
	const semuaRow = rows.map((row) => ({ ...row, id: row.userId }));
	// Di layar lebar, akun pertama langsung terbuka supaya panel kanan tidak kosong.
	const terpilih =
		tab === "akun"
			? (pilihan.id ?? ((pilihan.lebar && semuaRow[0]?.id) || null))
			: null;
	const utama =
		tab === "akun"
			? {
					label: "Tambah akun",
					icon: ikon(Plus),
					onClick: () => setFormFor({ account: null }),
				}
			: {
					label: "Periode baru",
					icon: ikon(Plus),
					onClick: () => setPeriodeBaru((n) => n + 1),
				};
	const kepala = (
		<div ref={panel} className="flex min-w-0 flex-col gap-4">
			<TabIkon
				label="Bagian administrasi"
				pilihan={TAB}
				nilai={tab}
				ubah={setTab}
			/>
			<ModuleHeader
				title="Administrasi akun"
				hero={{
					art: ART,
					eyebrow: "Kelola",
					stats: list.data && [
						{
							label: search || status !== "all" ? "Akun cocok" : "Akun",
							value: list.data.total,
						},
						...(periods.data
							? [{ label: "Periode menjabat", value: periods.data.length }]
							: []),
					],
				}}
				primaryAction={utama}
				menuLabel="Aksi akun"
				menu={
					tab === "akun"
						? [
								{
									label: "Impor CSV",
									icon: <UploadSimple size={18} />,
									onSelect: () => setCsvOpen(true),
								},
								{
									label: "Akun Ditmawa",
									icon: <ShieldCheck size={18} />,
									onSelect: () => setDitmawaOpen(true),
								},
							]
						: []
				}
			/>
		</div>
	);
	const aksi = (row: AccountRow): DaftarAksiIsi => [
		{
			label: "Ubah",
			icon: ikon(PencilSimpleLine),
			utama: true,
			onClick: () => setFormFor({ account: row }),
		},
		row.actor === "SR" && {
			label: "Hak akses",
			icon: ikon(ShieldCheck),
			onClick: () => setPermFor(row),
		},
		row.actor === "SR" && {
			label: "Tetapkan periode",
			icon: ikon(CalendarCheck),
			diMenu: true,
			onClick: () => {
				setPeriodId(periods.data?.[0]?.id ?? "");
				setPeriodFor(row);
			},
		},
		{
			label: "Reset kata sandi",
			icon: ikon(ArrowsClockwise),
			diMenu: true,
			onClick: () => setResetFor(row),
		},
		row.isActive && {
			label: "Arsipkan",
			icon: ikon(UserMinus),
			tone: "danger",
			diMenu: true,
			onClick: () => setArchiveFor(row),
		},
	];
	const daftar = (
		<div className="k-daftar">
			<DaftarModul
				label={`Akun ${JENIS[jenis]}`}
				tab={{
					label: "Jenis akun",
					nilai: jenis,
					ubah: (next) => {
						setJenis(next);
						setPage(1);
						if (pilihan.id) pilihan.tutup();
					},
					pilihan: [
						{ value: "SR", label: "SR" },
						{ value: "DT", label: "Dorm Team" },
						{ value: "DITMAWA", label: "Ditmawa" },
					],
				}}
				cari={{
					label: "Cari nama, NIM, atau email",
					contoh: "Cari nama, NIM, atau email",
					nilai: search,
					ubah: (next) => {
						setSearch(next);
						setPage(1);
					},
					filter: {
						title: "Filter akun",
						activeCount: status === "all" ? 0 : 1,
						onReset: () => {
							setStatus("all");
							setPage(1);
						},
						content: (
							<div className="flex flex-col gap-2">
								<span className="rs-text-label text-[var(--rs-ink-muted)]">
									Status akun
								</span>
								<div className="flex flex-wrap gap-2">
									{(
										[
											["all", "Semua"],
											["active", "Aktif"],
											["inactive", "Nonaktif"],
										] as const
									).map(([value, label]) => (
										<Chip
											key={value}
											selected={status === value}
											onSelectedChange={() => {
												setStatus(value);
												setPage(1);
											}}
										>
											{label}
										</Chip>
									))}
								</div>
							</div>
						),
					},
				}}
				query={list}
				items={semuaRow}
				art={ART}
				terpilih={terpilih}
				onBuka={pilihan.buka}
				baris={(row) => ({
					ikon: <Avatar name={row.name} foto={row.foto} />,
					judul: row.name,
					meta:
						row.actor === "SR"
							? [
									row.position ?? row.positionCode,
									row.department ?? row.departmentCode,
									row.building,
								]
									.filter(Boolean)
									.join(" · ")
							: [row.nim, row.building].filter(Boolean).join(" · "),
					aksi: aksi(row).map(
						(x) =>
							x && {
								label: x.label,
								icon: x.icon,
								onSelect: x.onClick,
								tone: x.tone ?? (x.utama ? "utama" : undefined),
							},
					),
					penanda: !row.isActive ? (
						<Badge tone="neutral" showDot={false}>
							Nonaktif
						</Badge>
					) : (
						row.isSuperadmin && (
							<Badge tone="info" showDot={false}>
								Superadmin
							</Badge>
						)
					),
				})}
				kosong={{
					title: "Belum ada akun, nih",
					description: "Tambah satu-satu, atau impor CSV biar sat set.",
				}}
			/>
			{totalPages > 1 && (
				<div className="flex items-center justify-between gap-2">
					<Button
						variant="secondary"
						disabled={page <= 1}
						onClick={() => setPage(page - 1)}
					>
						Sebelumnya
					</Button>
					<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
						{`${page} / ${totalPages}`}
					</span>
					<Button
						variant="secondary"
						disabled={page >= totalPages}
						onClick={() => setPage(page + 1)}
					>
						Berikutnya
					</Button>
				</div>
			)}
		</div>
	);
	return (
		<>
			<DuaPanel
				testId="screen-AKN-10"
				kepala={kepala}
				daftar={daftar}
				kunci={tab}
				arah={arah}
				terpilih={terpilih}
				art={ART}
				isi={
					terpilih && (
						<IsiAkun
							key={terpilih}
							userId={terpilih}
							aksi={aksi}
							onNama={onNama}
							tutup={pilihan.tutup}
						/>
					)
				}
				ajakan={{
					title: "Pilih akun",
					description:
						"Pilih akunnya, nanti data dan hak aksesnya muncul di sini.",
				}}
				penuh={
					tab === "periode" && (
						<div key={tab} className="k-dua-penuh" data-arah={arah}>
							<PeriodsPanel buat={periodeBaru} />
						</div>
					)
				}
			/>
			{!pilihan.lebar && !pilihan.id && (
				<TombolMelayang panel={panel} {...utama} />
			)}
			{references.data && (
				<AccountFormSheet
					open={formFor !== null}
					account={formFor?.account ?? null}
					references={references.data}
					onClose={() => setFormFor(null)}
					onCreated={setCredential}
				/>
			)}
			<CsvImportSheet open={csvOpen} onClose={() => setCsvOpen(false)} />
			<DitmawaSheet
				open={ditmawaOpen}
				onClose={() => setDitmawaOpen(false)}
				onCreated={setCredential}
			/>
			<PermissionsSheet account={permFor} onClose={() => setPermFor(null)} />
			<CredentialDialog
				credential={credential}
				onClose={() => setCredential(null)}
			/>
			<Dialog
				open={archiveFor !== null}
				onOpenChange={(o) => !o && setArchiveFor(null)}
				title={`Arsipkan ${archiveFor?.name ?? "akun"}?`}
				description="Akun dinonaktifkan dan semua sesi masuknya dicabut. Riwayat tetap tersimpan."
				confirmLabel="Arsipkan"
				confirmTone="danger"
				confirmLoading={archive.isPending}
				onConfirm={async () => {
					if (!archiveFor) return;
					await guarded(
						() =>
							archive.mutateAsync({
								userId: archiveFor.userId,
								expectedUpdatedAt: new Date(archiveFor.updatedAt).toISOString(),
							}),
						"Akun diarsipkan.",
					);
					setArchiveFor(null);
				}}
			/>
			<Dialog
				open={resetFor !== null}
				onOpenChange={(o) => !o && setResetFor(null)}
				icon={<KeyReturn size={28} />}
				title={`Reset kata sandi ${resetFor?.name ?? ""}?`}
				description="Kata sandi sementara baru dibuat dan semua sesi masuknya dicabut."
				confirmLabel="Reset"
				confirmLoading={reset.isPending}
				onConfirm={async () => {
					if (!resetFor) return;
					const target = resetFor;
					try {
						const res = await reset.mutateAsync({ userId: target.userId });
						setCredential({
							name: target.name,
							nim: target.nim,
							password: res.temporaryPassword,
						});
						await queryClient.invalidateQueries();
					} catch (err) {
						notify.error(adminErrorMessage(err));
					}
					setResetFor(null);
				}}
			/>
			<Sheet
				open={periodFor !== null}
				onOpenChange={(o) => !o && setPeriodFor(null)}
				side="right"
				title="Tetapkan periode menjabat"
				description={periodFor?.name}
				footer={
					<>
						<Button variant="secondary" onClick={() => setPeriodFor(null)}>
							Batal
						</Button>
						<Button
							variant="primary"
							disabled={!periodId}
							loading={assign.isPending}
							onClick={async () => {
								if (!periodFor) return;
								if (
									await guarded(
										() =>
											assign.mutateAsync({
												periodId,
												userIds: [periodFor.userId],
											}),
										"Periode ditetapkan.",
									)
								)
									setPeriodFor(null);
							}}
						>
							Tetapkan
						</Button>
					</>
				}
			>
				<SelectField
					id="assign-period"
					label="Periode"
					placeholder="Pilih periode"
					value={periodId}
					onChange={(e) => setPeriodId(e.target.value)}
					options={(periods.data ?? []).map((p) => ({
						value: p.id,
						label: `${p.name} (${p.startsOn} s/d ${p.endsOn})`,
					}))}
				/>
			</Sheet>
		</>
	);
}
