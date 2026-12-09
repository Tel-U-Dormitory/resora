"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, Plus } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { queryErrorMessage } from "@/utils/request-error";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";
import { AccountModal } from "../accounts/account-modal";

export default function AccountPeriodManager({
	selected,
	onAssigned,
	onPeriodChange,
	children,
}: {
	selected: string[];
	onAssigned: () => void;
	onPeriodChange: (id: string) => void;
	children: ReactNode;
}) {
	const periods = useQuery({
		...trpc.identity.listPeriods.queryOptions(),
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const snapshot = useQuery({
		...trpc.identity.accountSnapshot.queryOptions(),
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const [modal, setModal] = useState<"create" | "extend" | "assign" | null>(
		null,
	);
	const [periodId, setPeriodId] = useState("");
	const [name, setName] = useState("");
	const [startsOn, setStartsOn] = useState("");
	const [endsOn, setEndsOn] = useState("");
	const [extension, setExtension] = useState("");
	const [pending, setPending] = useState(false);
	const submitting = useRef(false);
	const period = periods.error
		? undefined
		: periods.data?.find((row) => row.id === periodId);
	function choosePeriod(id: string) {
		setPeriodId(id);
		onPeriodChange(id);
		setExtension("");
	}
	function open(action: typeof modal) {
		setModal(action);
	}
	async function run(operation: () => Promise<string>) {
		if (submitting.current) return;
		submitting.current = true;
		setPending(true);
		try {
			const success = await operation();
			toast.success(success);
			setModal(null);
			void queryClient.invalidateQueries({
				queryKey: trpc.identity.listPeriods.pathKey(),
			});
			void queryClient.invalidateQueries({
				queryKey: trpc.identity.accountSnapshot.pathKey(),
			});
		} catch (failure) {
			toast.error(
				`${queryErrorMessage(failure)} Perbarui data sebelum mencoba lagi bila hasil belum pasti.`,
			);
		} finally {
			submitting.current = false;
			setPending(false);
		}
	}
	const selectedAccounts = snapshot.error
		? []
		: (snapshot.data?.accounts.filter((a) => selected.includes(a.userId)) ??
			[]);
	return (
		<div className="space-y-4">
			<Card>
				<CardContent className="space-y-4">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<h2 className="text-foreground text-subtitle">
							1. Tentukan periode tujuan
						</h2>
						<Button
							variant="outline"
							size="sm"
							leftIcon={<Plus size={15} aria-hidden="true" />}
							disabled={pending}
							onClick={() => open("create")}
						>
							Tambah periode
						</Button>
					</div>
					<div className="flex flex-wrap items-end gap-2">
						<div className="min-w-0 flex-1 space-y-1.5">
							<Label
								htmlFor="assign-period"
								className="font-normal text-caption"
							>
								Periode menjabat
							</Label>
							<Select
								id="assign-period"
								value={periodId}
								disabled={pending || !periods.data || !!periods.error}
								onChange={(e) => choosePeriod(e.target.value)}
							>
								<option value="">Pilih periode</option>
								{!periods.error &&
									periods.data?.map((row) => (
										<option key={row.id} value={row.id}>
											{row.name} · {row.startsOn} – {row.endsOn}
										</option>
									))}
							</Select>
						</div>
						{period && (
							<IconAction
								label={`Perpanjang tanggal akhir ${period.name}`}
								tooltip="Perpanjang tanggal akhir"
								disabled={pending}
								icon={<CalendarPlus size={17} aria-hidden="true" />}
								onClick={() => {
									setExtension("");
									open("extend");
								}}
							/>
						)}
					</div>
					<p className="text-body text-muted-foreground">
						Tanggal mengikuti WIB, termasuk hari terakhir. Untuk SR yang lanjut,
						tambahkan ke periode berikutnya. Perpanjangan tanggal berlaku untuk
						seluruh anggota periode.
					</p>
					{periods.isPending && (
						<p role="status" className="text-body">
							Memuat periode…
						</p>
					)}
					{periods.data?.length === 0 && (
						<p className="text-body text-muted-foreground">
							Belum ada periode. Pilih Tambah periode untuk memulai.
						</p>
					)}
					{periods.error && (
						<div role="alert">
							<p className="text-body text-destructive">
								{queryErrorMessage(periods.error)}
							</p>
							<Button variant="outline" onClick={() => void periods.refetch()}>
								Coba kembali
							</Button>
						</div>
					)}
				</CardContent>
			</Card>
			{children}
			<div className="resora-admin-period-actions z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface/95 p-3.5 shadow-md backdrop-blur-sm">
				<p className="text-body">
					<span className="font-semibold">
						{selected.length} anggota dipilih
					</span>
					<span className="block font-normal text-caption text-muted-foreground">
						{period
							? `Tujuan: ${period.name}`
							: "Pilih periode tujuan untuk melanjutkan"}
					</span>
				</p>
				<Button
					disabled={
						pending ||
						!!snapshot.error ||
						!!periods.error ||
						!periodId ||
						!selected.length ||
						selected.length > 200
					}
					onClick={() => open("assign")}
				>
					Tinjau penetapan
				</Button>
			</div>
			{modal === "create" && (
				<AccountModal
					title="Buat periode menjabat"
					description="Nama kategori membantu administrator mengenali angkatan SR."
					busy={pending}
					onClose={() => setModal(null)}
				>
					<form
						className="space-y-4"
						onSubmit={(e) => {
							e.preventDefault();
							void run(async () => {
								const created = await trpcClient.identity.createPeriod.mutate({
									name,
									startsOn,
									endsOn,
								});
								choosePeriod(created.id);
								setName("");
								setStartsOn("");
								setEndsOn("");
								return "Periode dibuat. Lanjutkan dengan memilih anggota.";
							});
						}}
					>
						<div className="space-y-2">
							<Label htmlFor="period-name">Nama / kategori periode</Label>
							<Input
								id="period-name"
								required
								maxLength={100}
								value={name}
								disabled={pending}
								onChange={(e) => setName(e.target.value)}
								placeholder="SR XIV 2026–2027"
							/>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="period-start">Tanggal mulai (WIB)</Label>
								<Input
									id="period-start"
									type="date"
									required
									value={startsOn}
									disabled={pending}
									onChange={(e) => setStartsOn(e.target.value)}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="period-end">Tanggal akhir (WIB)</Label>
								<Input
									id="period-end"
									type="date"
									required
									min={startsOn || undefined}
									value={endsOn}
									disabled={pending}
									onChange={(e) => setEndsOn(e.target.value)}
								/>
							</div>
						</div>
						<Button
							type="submit"
							fullWidth
							loading={pending}
							disabled={pending}
						>
							Buat periode
						</Button>
					</form>
				</AccountModal>
			)}
			{modal === "extend" && period && (
				<AccountModal
					title={`Perpanjang ${period.name}`}
					description={`Tanggal akhir saat ini: ${period.endsOn} (WIB). Perubahan berlaku untuk seluruh anggota periode.`}
					busy={pending}
					onClose={() => setModal(null)}
				>
					<form
						className="space-y-4"
						onSubmit={(e) => {
							e.preventDefault();
							void run(async () => {
								await trpcClient.identity.extendPeriod.mutate({
									periodId,
									endsOn: extension,
								});
								return "Tanggal akhir periode diperpanjang.";
							});
						}}
					>
						<div className="space-y-2">
							<Label htmlFor="period-extension">Tanggal akhir baru (WIB)</Label>
							<Input
								id="period-extension"
								type="date"
								min={period.endsOn}
								required
								value={extension}
								disabled={pending}
								onChange={(e) => setExtension(e.target.value)}
							/>
						</div>
						<Button
							fullWidth
							type="submit"
							loading={pending}
							disabled={pending || extension <= period.endsOn}
						>
							Konfirmasi perpanjangan seluruh anggota
						</Button>
					</form>
				</AccountModal>
			)}
			{modal === "assign" && period && (
				<AccountModal
					title="Tinjau penetapan periode"
					description={`${selected.length} anggota akan ditambahkan ke ${period.name}, ${period.startsOn} – ${period.endsOn} (WIB).`}
					busy={pending}
					onClose={() => setModal(null)}
				>
					<div className="space-y-4">
						<ul className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-border p-3 text-body">
							{selectedAccounts.map((a) => (
								<li key={a.userId}>
									{a.name}{" "}
									<span className="text-muted-foreground">
										· {a.nim}
										{!a.isActive && " · Diarsipkan manual"}
									</span>
								</li>
							))}
						</ul>
						<p className="text-body text-muted-foreground">
							Riwayat periode sebelumnya tetap tersimpan. Keanggotaan yang sudah
							ada tidak digandakan. Akun yang diarsipkan manual tetap nonaktif.
						</p>
						<Button
							fullWidth
							loading={pending}
							disabled={pending || !!snapshot.error || !!periods.error}
							onClick={() =>
								void run(async () => {
									const result = await trpcClient.identity.assignPeriod.mutate({
										periodId,
										userIds: selected,
									});
									onAssigned();
									return `${result.assigned} anggota baru ditetapkan ke periode.`;
								})
							}
						>
							Konfirmasi penetapan
						</Button>
					</div>
				</AccountModal>
			)}
		</div>
	);
}
