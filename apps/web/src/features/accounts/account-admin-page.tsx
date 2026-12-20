"use client";

import {
	ArrowsClockwise,
	CalendarCheck,
	KeyReturn,
	PencilSimpleLine,
	Plus,
	ShieldCheck,
	UploadSimple,
	UserMinus,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { Dialog } from "@resora/ui/components/dialog";
import { EmptyState } from "@resora/ui/components/empty-state";
import { SelectField } from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import { AccountFormSheet, type AccountRow } from "./account-form";
import { type Credential, CredentialDialog } from "./credential-dialog";
import { CsvImportSheet } from "./csv-import";
import { DitmawaSheet } from "./ditmawa-panel";
import { PeriodsPanel } from "./periods-panel";
import { PermissionsSheet } from "./permissions-sheet";

type Tab = "akun" | "periode";

export function AccountAdminPage() {
	const queryClient = useQueryClient();
	const [tab, setTab] = React.useState<Tab>("akun");
	const [search, setSearch] = React.useState("");
	const [status, setStatus] = React.useState<"all" | "active" | "inactive">(
		"all",
	);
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
	const [error, setError] = React.useState<string | null>(null);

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
			isActive: status === "all" ? undefined : status === "active",
			page,
			pageSize: 20,
		}),
		retry: false,
	});
	const archive = useMutation(trpc.identity.archiveAccount.mutationOptions());
	const reset = useMutation(
		trpc.identity.resetAccountPassword.mutationOptions(),
	);
	const assign = useMutation(trpc.identity.assignPeriod.mutationOptions());

	const rows = (list.data?.accounts ?? []) as AccountRow[] &
		{
			tenureStatus?: string;
			department?: string;
			position?: string;
			building?: string;
			isSuperadmin?: boolean;
		}[];
	const totalPages = Math.max(1, Math.ceil((list.data?.total ?? 0) / 20));

	async function guarded(action: () => Promise<unknown>, done: string) {
		setError(null);
		try {
			await action();
			await queryClient.invalidateQueries();
			notify.success(done);
			return true;
		} catch (err) {
			setError(adminErrorMessage(err));
			return false;
		}
	}

	return (
		<div className="flex flex-col gap-5" data-testid="screen-AKN-10">
			<header className="flex flex-wrap items-end justify-between gap-3">
				<h1 className="rs-text-page-title text-[var(--rs-ink)]">
					Administrasi akun
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>
				{tab === "akun" && (
					<div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
						<Button
							variant="secondary"
							leadingIcon={<UploadSimple size={18} />}
							onClick={() => setCsvOpen(true)}
						>
							Impor CSV
						</Button>
						<Button variant="secondary" onClick={() => setDitmawaOpen(true)}>
							Akun Ditmawa
						</Button>
						<Button
							variant="primary"
							className="order-first col-span-2 sm:order-none sm:col-span-1"
							leadingIcon={<Plus size={18} weight="bold" />}
							onClick={() => setFormFor({ account: null })}
						>
							Tambah akun
						</Button>
					</div>
				)}
			</header>
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<Segmented
					ariaLabel="Bagian administrasi"
					value={tab}
					onValueChange={setTab}
					options={[
						{ value: "akun", label: "Akun SR" },
						{ value: "periode", label: "Periode menjabat" },
					]}
				/>
				{tab === "akun" && (
					<SearchFilterBar
						id="acc-search"
						ariaLabel="Cari nama, NIM, atau email"
						placeholder="Cari nama, NIM, atau email…"
						value={search}
						onValueChange={(next) => {
							setSearch(next);
							setPage(1);
						}}
						className="w-full sm:max-w-80"
						filter={{
							title: "Filter akun",
							description: "Saring daftar akun berdasarkan status aktif.",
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
												{ value: "all", label: "Semua" },
												{ value: "active", label: "Aktif" },
												{ value: "inactive", label: "Nonaktif" },
											] as const
										).map((opt) => (
											<Chip
												key={opt.value}
												selected={status === opt.value}
												onSelectedChange={() => {
													setStatus(opt.value);
													setPage(1);
												}}
											>
												{opt.label}
											</Chip>
										))}
									</div>
								</div>
							),
						}}
					/>
				)}
			</div>

			{tab === "periode" ? (
				<PeriodsPanel />
			) : (
				<>
					{error && (
						<p
							role="alert"
							className="rs-text-meta rounded-rs-md bg-[var(--rs-danger-bg)] px-3.5 py-2.5 text-[var(--rs-danger-ink)]"
						>
							{error}
						</p>
					)}
					{list.isLoading ? (
						<Card padding="none" className="p-2">
							<SkeletonRow />
							<SkeletonRow />
						</Card>
					) : rows.length === 0 ? (
						<EmptyState
							title="Tidak ada akun"
							description="Ubah kata kunci atau filter, atau tambah akun baru."
						/>
					) : (
						<Card padding="none" className="p-2" data-testid="account-rows">
							{rows.map((row) => {
								const extra = row as unknown as {
									department?: string;
									position?: string;
									building?: string;
									isSuperadmin?: boolean;
									tenureStatus?: string;
								};
								return (
									<ListRow
										key={row.userId}
										title={
											<span className="flex flex-wrap items-center gap-2">
												{row.name}
												{!row.isActive && (
													<Badge tone="neutral">Nonaktif</Badge>
												)}
												{extra.isSuperadmin && (
													<Badge tone="info">Superadmin</Badge>
												)}
											</span>
										}
										meta={`${row.nim} · ${extra.department ?? row.departmentCode} · ${extra.position ?? row.positionCode}${extra.building ? ` · ${extra.building}` : ""}`}
										trailing={
											<ActionMenu
												label={`Aksi untuk ${row.name}`}
												items={[
													{
														label: "Ubah",
														icon: <PencilSimpleLine size={18} />,
														onSelect: () => setFormFor({ account: row }),
													},
													{
														label: "Hak akses",
														icon: <ShieldCheck size={18} />,
														onSelect: () => setPermFor(row),
													},
													{
														label: "Tetapkan periode",
														icon: <CalendarCheck size={18} />,
														onSelect: () => {
															setPeriodId(periods.data?.[0]?.id ?? "");
															setPeriodFor(row);
														},
													},
													{
														label: "Reset kata sandi",
														icon: <ArrowsClockwise size={18} />,
														onSelect: () => setResetFor(row),
													},
													{
														label: "Arsipkan",
														icon: <UserMinus size={18} />,
														tone: "danger",
														disabled: !row.isActive,
														onSelect: () => setArchiveFor(row),
													},
												]}
											/>
										}
									/>
								);
							})}
						</Card>
					)}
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
								{page} / {totalPages}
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
				</>
			)}

			{references.data && (
				<AccountFormSheet
					open={formFor !== null}
					account={formFor?.account ?? null}
					references={references.data as never}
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
					setError(null);
					try {
						const res = await reset.mutateAsync({ userId: target.userId });
						setCredential({
							name: target.name,
							nim: target.nim,
							password: res.temporaryPassword,
						});
						await queryClient.invalidateQueries();
					} catch (err) {
						setError(adminErrorMessage(err));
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
		</div>
	);
}
