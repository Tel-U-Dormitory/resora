"use client";

import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@resora/ui/components/dialog";
import { X } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { Button } from "@/components/ui/button";

export function AccountModal({
	title,
	description,
	busy,
	onClose,
	children,
}: {
	title: string;
	description: string;
	busy?: boolean;
	onClose: () => void;
	children: ReactNode;
}) {
	const titleRef = useRef<HTMLHeadingElement>(null);
	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open && !busy) onClose();
			}}
		>
			<DialogContent
				className="resora-admin-dialog resora-administration-dialog"
				initialFocus={titleRef}
			>
				<div className="mb-5 flex items-start justify-between gap-3">
					<div className="space-y-1.5">
						<DialogTitle
							ref={titleRef}
							tabIndex={-1}
							className="font-semibold text-xl outline-none"
						>
							{title}
						</DialogTitle>
						<DialogDescription className="text-muted-foreground text-sm">
							{description}
						</DialogDescription>
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon"
						data-resora-icon-action=""
						aria-label="Tutup dialog"
						title="Tutup"
						disabled={busy}
						onClick={onClose}
						className="shrink-0 rounded-full text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
					>
						<X size={18} aria-hidden="true" />
					</Button>
				</div>
				{children}
			</DialogContent>
		</Dialog>
	);
}
