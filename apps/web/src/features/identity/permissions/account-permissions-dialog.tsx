"use client";

import { Checkbox } from "@resora/ui/components/checkbox";
import { Label } from "@resora/ui/components/label";
import { useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { queryErrorMessage } from "@/utils/request-error";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";
import { AccountModal } from "../accounts/account-modal";

function permissionError(error: unknown) {
	if (error instanceof TRPCClientError) {
		switch (error.message) {
			case "SUPERADMIN_REQUIRED":
				return "Hanya Super Admin yang dapat mengelola hak akses.";
			case "PERMISSION_TARGET_INELIGIBLE":
				return "Akun tidak lagi memenuhi syarat untuk menerima izin ini.";
			case "PERMISSION_ALREADY_INTRINSIC":
				return "Izin sudah menjadi izin bawaan jabatan. Grant tambahan tidak diperlukan.";
			case "ACCOUNT_NOT_FOUND":
				return "Akun tidak ditemukan. Tutup dialog dan perbarui daftar akun.";
		}
		if (error.data?.code === "CONFLICT")
			return "Status izin berubah. Periksa data terbaru sebelum mencoba kembali.";
	}
	return queryErrorMessage(error);
}

export default function AccountPermissionsDialog({
	userId,
	onClose,
}: {
	userId: string;
	onClose: () => void;
}) {
	const [desiredByCode, setDesiredByCode] = useState<Record<string, boolean>>(
		{},
	);
	const [confirm, setConfirm] = useState(false);
	const [pending, setPending] = useState(false);
	const submitting = useRef(false);
	const options = trpc.identity.accountPermissions.queryOptions({ userId });
	const query = useQuery({
		...options,
		staleTime: 0,
		refetchOnMount: "always",
		retry: false,
		meta: { errorHandledLocally: true },
	});
	// A reopened dialog waits for its own server read, never another target's cache.
	const data =
		query.isFetchedAfterMount && query.data?.target.userId === userId
			? query.data
			: undefined;
	const permissionList =
		data?.permissions && data.permissions.length > 0
			? data.permissions
			: data?.permission
				? [data.permission]
				: [];
	const permByCode = new Map<string, (typeof permissionList)[number]>(
		permissionList.map((p) => [p.code, p]),
	);
	const permission = data?.permission;
	const getSelected = (code: string) =>
		desiredByCode[code] ?? permByCode.get(code)?.explicit ?? false;
	const changedItems = permissionList.filter(
		(item) => getSelected(item.code) !== item.explicit,
	);
	const hasRevocation = changedItems.some(
		(item) => !getSelected(item.code) && item.explicit,
	);
	const canSave = Boolean(
		data &&
			changedItems.length > 0 &&
			changedItems.every(
				(item) =>
					!getSelected(item.code) ||
					(item.eligibleForGrant && data.catalog.length > 0),
			),
	);
	const groups = new Map<string, NonNullable<typeof data>["catalog"]>();
	for (const entry of data?.catalog ?? []) {
		const group = groups.get(entry.category) ?? [];
		group.push(entry);
		groups.set(entry.category, group);
	}
	const cleanupItems = permissionList.filter(
		(item) => item.explicit && (!data?.catalog.length || item.intrinsic),
	);
	const selectCode = (code: string, checked: boolean) => {
		setDesiredByCode((prev) => ({ ...prev, [code]: checked }));
		setConfirm(false);
	};
	return (
		<AccountModal
			title="Kelola Hak Akses"
			description={
				data
					? `Atur izin tambahan untuk ${data.target.name} (${data.target.nim ?? "Tanpa NIM"}).`
					: "Memuat hak akses akun terpilih."
			}
			busy={pending}
			onClose={() => {
				if (!submitting.current) onClose();
			}}
		>
			{query.isError ? (
				<div role="alert" className="space-y-3">
					<p>{permissionError(query.error)}</p>
					<Button variant="outline" onClick={() => void query.refetch()}>
						Coba lagi
					</Button>
				</div>
			) : !data ? (
				<p role="status">Memuat hak akses…</p>
			) : (
				<form
					className="space-y-4 break-words"
					onSubmit={async (event) => {
						event.preventDefault();
						if (submitting.current || !canSave) return;
						if (hasRevocation && !confirm) {
							setConfirm(true);
							return;
						}
						submitting.current = true;
						setPending(true);
						try {
							let latestResult: Awaited<
								ReturnType<
									typeof trpcClient.identity.setAccountPermission.mutate
								>
							> | null = null;
							let anyChanged = false;
							for (const item of changedItems) {
								latestResult =
									await trpcClient.identity.setAccountPermission.mutate({
										userId,
										permissionCode: item.code,
										enabled: getSelected(item.code),
									});
								if (latestResult.changed) anyChanged = true;
							}
							if (latestResult) {
								queryClient.setQueryData(options.queryKey, latestResult);
							}
							setDesiredByCode({});
							setConfirm(false);
							toast.success(
								anyChanged
									? "Hak akses berhasil diperbarui."
									: "Status izin sudah sesuai dengan data terbaru.",
							);
						} catch (failure) {
							toast.error(permissionError(failure));
						} finally {
							// Refresh even after conflicts; keep the operator's selection on failure.
							try {
								await queryClient.invalidateQueries(
									{ queryKey: options.queryKey },
									{ throwOnError: true },
								);
							} catch {
								toast.error(
									"Status terbaru belum dapat dimuat. Coba muat ulang hak akses.",
								);
							}
							submitting.current = false;
							setPending(false);
						}
					}}
				>
					<dl className="grid grid-cols-2 gap-2 text-body">
						<dt>Nama</dt>
						<dd>{data.target.name}</dd>
						<dt>NIM</dt>
						<dd>{data.target.nim ?? "—"}</dd>
						<dt>Departemen</dt>
						<dd>{data.target.departmentCode ?? "—"}</dd>
						<dt>Jabatan</dt>
						<dd>{data.target.positionCode ?? "—"}</dd>
					</dl>
					{!data.catalog.length && (
						<p className="text-body text-muted-foreground">
							Belum ada hak akses tambahan yang tersedia untuk departemen ini.
						</p>
					)}
					{Array.from(groups, ([category, entries]) => (
						<fieldset
							key={category}
							className="space-y-4 rounded-xl border p-4"
							disabled={pending}
						>
							<legend className="px-1 font-semibold">
								{entries[0]?.categoryLabel}
							</legend>
							{entries.map((entry) => {
								const item = permByCode.get(entry.code) ?? permission;
								const selected = getSelected(entry.code);
								return (
									<div key={entry.code} className="space-y-2">
										<div className="flex items-start gap-3">
											<Checkbox
												id={`permission-${entry.code}`}
												checked={item?.intrinsic || selected}
												disabled={
													pending ||
													item?.intrinsic ||
													(!item?.eligibleForGrant && !item?.explicit)
												}
												onCheckedChange={(checked) =>
													selectCode(entry.code, Boolean(checked))
												}
											/>
											<div className="min-w-0 space-y-1">
												<Label htmlFor={`permission-${entry.code}`}>
													{entry.label}
												</Label>
												<p className="text-body text-muted-foreground">
													{entry.description}
												</p>
											</div>
										</div>
										{item?.intrinsic ? (
											<p className="text-body">Izin bawaan jabatan</p>
										) : (
											<p className="text-body">
												Izin eksplisit:{" "}
												{item?.explicit ? "Diberikan" : "Belum diberikan"}
											</p>
										)}
										<p className="text-body text-muted-foreground">
											Akses efektif saat ini:{" "}
											{item?.effective ? "Aktif" : "Tidak aktif"}
										</p>
										{!item?.eligibleForGrant && !item?.intrinsic && (
											<p className="text-body text-muted-foreground">
												{data.target.isActive
													? "Akun belum memenuhi syarat periode aktif, penugasan, atau akses operasional."
													: "Akun tidak aktif."}{" "}
												Grant baru tidak tersedia; izin eksplisit yang tersimpan
												tetap dapat dicabut.
											</p>
										)}
									</div>
								);
							})}
						</fieldset>
					))}
					{cleanupItems.map((item, idx) => {
						const controlId =
							idx === 0 ? "old-permission" : `old-permission-${item.code}`;
						return (
							<fieldset
								key={`cleanup-${item.code}`}
								className="space-y-2 rounded-xl border p-4"
								disabled={pending}
							>
								<legend className="px-1 font-semibold">
									{item.intrinsic
										? "Izin eksplisit tersimpan"
										: "Izin lama tidak berlaku"}
								</legend>
								<div className="flex items-start gap-3">
									<Checkbox
										id={controlId}
										checked={getSelected(item.code)}
										disabled={pending}
										onCheckedChange={(checked) =>
											selectCode(item.code, Boolean(checked))
										}
									/>
									<Label htmlFor={controlId}>{item.label}</Label>
								</div>
								<p className="text-body text-muted-foreground">
									Grant tersimpan dapat dicabut.{" "}
									{item.intrinsic
										? "Izin bawaan jabatan tetap berlaku."
										: "Grant ini tidak memberi akses di departemen saat ini; dapat berlaku lagi jika akun kembali eligible di HCO."}
								</p>
							</fieldset>
						);
					})}
					{confirm && (
						<div className="space-y-2 rounded-xl border p-4" role="alert">
							<p>{`Cabut izin ${changedItems
								.filter((i) => !getSelected(i.code) && i.explicit)
								.map((i) => i.label)
								.join(", ")} dari ${data.target.name}?`}</p>
							<p className="text-body text-muted-foreground">
								Akses melalui grant ini dicabut pada operasi backend berikutnya
								tanpa perlu logout. Izin bawaan jabatan tetap berlaku.
							</p>
							<Button
								variant="outline"
								disabled={pending}
								onClick={() => setConfirm(false)}
							>
								Batal
							</Button>
						</div>
					)}
					<Button
						type="submit"
						fullWidth
						loading={pending}
						disabled={pending || !canSave}
					>
						{confirm ? "Cabut Izin" : "Simpan Perubahan"}
					</Button>
				</form>
			)}
		</AccountModal>
	);
}
