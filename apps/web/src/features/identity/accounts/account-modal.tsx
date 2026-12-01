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
				className="resora-admin-dialog resora-administration-dialog flex max-h-[88dvh] flex-col overflow-hidden p-0"
				initialFocus={titleRef}
			>
				<div className="flex shrink-0 items-start justify-between gap-3 border-border border-b px-5 py-4">
					<div className="min-w-0 space-y-1">
						<DialogTitle
							ref={titleRef}
							tabIndex={-1}
							className="font-bold text-lg outline-none sm:text-xl"
						>
							{title}
						</DialogTitle>
						<DialogDescription className="text-muted-foreground text-xs sm:text-sm">
							{description}
						</DialogDescription>
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						data-resora-icon-action=""
						aria-label="Tutup dialog"
						title="Tutup"
						disabled={busy}
						onClick={onClose}
						className="shrink-0 rounded-lg text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
					>
						<X size={16} aria-hidden="true" />
					</Button>
				</div>
				<div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
					{children}
				</div>
			</DialogContent>
		</Dialog>
	);
}
