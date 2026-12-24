"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import { DotsThree } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export interface ActionMenuItem {
	label: string;
	icon?: React.ReactNode;
	onSelect: () => void;
	/** "danger" memberi teks merah untuk aksi berisiko; "utama" hanya menonjol di tombol geser. */
	tone?: "default" | "danger" | "utama";
	disabled?: boolean;
	/** `data-testid` untuk uji E2E. */
	testId?: string;
}

export interface ActionMenuProps {
	items: readonly ActionMenuItem[];
	/** Label tombol pemicu untuk pembaca layar, mis. "Aksi untuk Budi". */
	label: string;
	align?: "start" | "center" | "end";
	className?: string;
	/** `data-testid` tombol pemicu ⋯. */
	testId?: string;
}

/**
 * Menu aksi baris (⋯) bergaya kaca Apple: tombol bulat ikon titik tiga, popup
 * kaca tebal (blur + rim cahaya) dengan item berikon. Keyboard & fokus dari
 * Base UI Menu; muncul dengan fade + skala dari titik asal.
 */
export function ActionMenu({
	items,
	label,
	align = "end",
	className,
	testId,
}: ActionMenuProps) {
	return (
		<BaseMenu.Root>
			<BaseMenu.Trigger
				aria-label={label}
				data-testid={testId}
				className={cn(
					"inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-muted)] transition-[background-color,color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-surface-2)] hover:text-[var(--rs-ink)] active:scale-[0.94] data-[popup-open]:bg-[var(--rs-glass-bg-thick)] data-[popup-open]:text-[var(--rs-ink)] data-[popup-open]:shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]",
					className,
				)}
			>
				<DotsThree size={22} weight="bold" aria-hidden="true" />
			</BaseMenu.Trigger>
			<BaseMenu.Portal>
				<BaseMenu.Positioner align={align} sideOffset={6} className="z-[90]">
					<BaseMenu.Popup
						className={cn(
							"min-w-48 origin-(--transform-origin) rounded-rs-lg bg-[var(--rs-glass-bg-thick)] p-1.5 text-[var(--rs-ink)] shadow-[var(--rs-shadow-2)] outline-none backdrop-blur-2xl backdrop-saturate-150",
							"transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none",
							"data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
						)}
					>
						{items.map((item) => (
							<BaseMenu.Item
								key={item.label}
								disabled={item.disabled}
								data-testid={item.testId}
								onClick={item.onSelect}
								className={cn(
									"rs-text-menu flex min-h-11 cursor-pointer select-none items-center gap-3 rounded-rs-md px-3 outline-none transition-colors",
									"data-[disabled]:pointer-events-none data-[highlighted]:bg-[var(--rs-surface)] data-[disabled]:opacity-45",
									item.tone === "danger"
										? "text-[var(--rs-danger-ink)]"
										: "text-[var(--rs-ink)]",
								)}
							>
								{item.icon && (
									<span
										aria-hidden="true"
										className={cn(
											"inline-flex shrink-0",
											item.tone === "danger"
												? "text-[var(--rs-danger-ink)]"
												: "text-[var(--rs-ink-muted)]",
										)}
									>
										{item.icon}
									</span>
								)}
								{item.label}
							</BaseMenu.Item>
						))}
					</BaseMenu.Popup>
				</BaseMenu.Positioner>
			</BaseMenu.Portal>
		</BaseMenu.Root>
	);
}
