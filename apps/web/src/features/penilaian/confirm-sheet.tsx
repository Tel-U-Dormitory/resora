"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Confirmation step before an action that cannot be undone casually. */
export function ConfirmSheet({
	open,
	title,
	description,
	children,
	confirmLabel,
	danger,
	busy,
	onConfirm,
	onCancel,
}: {
	open: boolean;
	title: string;
	description?: string;
	children?: ReactNode;
	confirmLabel: string;
	danger?: boolean;
	busy?: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) {
	return (
		<BottomSheet
			open={open}
			onOpenChange={(next) => {
				if (!next && !busy) onCancel();
			}}
			title={title}
			description={description}
			footer={
				<div className="grid grid-cols-2 gap-2">
					<Button
						type="button"
						size="lg"
						variant="outline"
						disabled={busy}
						onClick={onCancel}
					>
						Batal
					</Button>
					<Button
						type="button"
						size="lg"
						variant={danger ? "danger" : "primary"}
						loading={busy}
						disabled={busy}
						onClick={onConfirm}
					>
						{confirmLabel}
					</Button>
				</div>
			}
		>
			{children}
		</BottomSheet>
	);
}
