"use client";

import { Badge } from "@resora/ui/components/badge";
import { Chip } from "@resora/ui/components/chip";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

/** Beri / cabut hak tambahan per akun (hak yang sudah melekat di jabatan tidak bisa dicabut). */
export function PermissionsSheet({
	account,
	onClose,
}: {
	account: { userId: string; name: string } | null;
	onClose: () => void;
}) {
	const queryClient = useQueryClient();
	const [error, setError] = React.useState<string | null>(null);
	const query = useQuery({
		...trpc.identity.accountPermissions.queryOptions({
			userId: account?.userId ?? "",
		}),
		enabled: account !== null,
		retry: false,
	});
	const mutation = useMutation(
		trpc.identity.setAccountPermission.mutationOptions(),
	);

	async function toggle(permissionCode: string, enabled: boolean) {
		if (!account) return;
		setError(null);
		try {
			await mutation.mutateAsync({
				userId: account.userId,
				permissionCode: permissionCode as never,
				enabled,
			});
			await queryClient.invalidateQueries();
			notify.success(enabled ? "Hak diberikan." : "Hak dicabut.");
		} catch (err) {
			setError(adminErrorMessage(err));
		}
	}

	return (
		<Sheet
			open={account !== null}
			onOpenChange={(open) => !open && onClose()}
			side="right"
			title="Hak akses tambahan"
			description={account?.name}
		>
			{query.isLoading ? (
				<SkeletonRow />
			) : (
				<div className="flex flex-col gap-4" data-testid="permission-list">
					{(query.data?.permissions ?? []).map((permission) => (
						<div
							key={permission.code}
							className="grid gap-2 border-[var(--rs-line)] border-b pb-4 last:border-b-0"
						>
							<span className="rs-text-item text-[var(--rs-ink)]">
								{permission.label}
							</span>
							<span className="rs-text-meta text-[var(--rs-ink-muted)]">
								{permission.description}
							</span>
							{permission.intrinsic ? (
								<Badge tone="success" className="justify-self-start">
									Sudah melekat di jabatan
								</Badge>
							) : permission.eligibleForGrant ? (
								<Chip
									className="justify-self-start"
									selected={permission.explicit}
									onSelectedChange={(next) =>
										void toggle(permission.code, next)
									}
								>
									{permission.explicit ? "Diberikan" : "Beri hak"}
								</Chip>
							) : (
								<Badge tone="neutral" className="justify-self-start">
									Akun ini tidak memenuhi syarat
								</Badge>
							)}
						</div>
					))}
					{error && (
						<p
							role="alert"
							className="rs-text-meta text-[var(--rs-danger-ink)]"
						>
							{error}
						</p>
					)}
				</div>
			)}
		</Sheet>
	);
}
