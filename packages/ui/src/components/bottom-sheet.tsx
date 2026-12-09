"use client";

import { Dialog } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Mobile-native bottom sheet (Design System 2.0). Below 1200px it rises from
 * the bottom edge with a drag handle; on desktop it becomes a centred dialog.
 * Focus management, Escape and backdrop dismissal come from Base UI Dialog.
 */
export function BottomSheet({
	open,
	onOpenChange,
	title,
	description,
	children,
	footer,
	hideTitle = false,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: ReactNode;
	children: ReactNode;
	footer?: ReactNode;
	hideTitle?: boolean;
}) {
	return (
		<Dialog.Root open={open} onOpenChange={onOpenChange}>
			<Dialog.Portal>
				<Dialog.Backdrop className="n-sheet-backdrop" />
				<Dialog.Popup className="n-sheet" data-slot="bottom-sheet">
					<span className="n-sheet-handle" aria-hidden="true" />
					<div className="n-sheet-head" data-hidden={hideTitle || undefined}>
						<Dialog.Title className="n-sheet-title">{title}</Dialog.Title>
						<Dialog.Close className="n-icon-btn" aria-label="Tutup">
							<XIcon aria-hidden="true" />
						</Dialog.Close>
					</div>
					{description && (
						<Dialog.Description className="n-sheet-desc">
							{description}
						</Dialog.Description>
					)}
					<div className="n-sheet-body">{children}</div>
					{footer && <div className="n-sheet-foot">{footer}</div>}
				</Dialog.Popup>
			</Dialog.Portal>
		</Dialog.Root>
	);
}
