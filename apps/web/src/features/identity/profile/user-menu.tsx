"use client";

import { Avatar, AvatarFallback } from "@resora/ui/components/avatar";
import { Button } from "@resora/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@resora/ui/components/dropdown-menu";
import { Skeleton } from "@resora/ui/components/skeleton";
import { ChevronDown, ChevronUp, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type RefObject, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import { clearClientCache } from "@/utils/trpc";

export default function UserMenu({
	name,
	compact = false,
	accountLabel = "Pengguna RESORA",
	onNavigate,
	container,
}: {
	name?: string;
	compact?: boolean;
	accountLabel?: string;
	onNavigate?: () => void;
	container?: RefObject<HTMLDialogElement | null>;
}) {
	const router = useRouter();
	const { data: session, isPending } = authClient.useSession();
	const [pending, setPending] = useState(false);
	const [open, setOpen] = useState(false);
	const inline = Boolean(container);
	const inlineRoot = useRef<HTMLDivElement>(null);
	const displayName = name ?? session?.user.name ?? "Pengguna RESORA";
	useEffect(() => {
		if (!inline || !open) return;
		const handlePointerDown = (event: PointerEvent) => {
			if (
				event.target instanceof Node &&
				!inlineRoot.current?.contains(event.target)
			)
				setOpen(false);
		};
		const handleEscape = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.stopPropagation();
				setOpen(false);
			}
		};
		document.addEventListener("pointerdown", handlePointerDown);
		document.addEventListener("keydown", handleEscape);
		return () => {
			document.removeEventListener("pointerdown", handlePointerDown);
			document.removeEventListener("keydown", handleEscape);
		};
	}, [inline, open]);
	const signOut = async () => {
		if (pending) return;
		setPending(true);
		try {
			const result = await authClient.signOut();
			if (result.error) {
				toast.error("Sesi belum berhasil diakhiri. Coba kembali.");
				return;
			}
			clearClientCache();
			onNavigate?.();
			router.replace("/login");
			router.refresh();
		} catch {
			toast.error("Layanan tidak tersedia. Sesi belum berhasil diakhiri.");
		} finally {
			setPending(false);
		}
	};
	if (isPending)
		return (
			<Skeleton
				className={compact ? "size-11 rounded-xl" : "h-11 w-full rounded-xl"}
			/>
		);
	if (!session)
		return (
			<Link
				className="focus-ring inline-flex h-9 items-center rounded-md border border-border px-4 text-subtitle hover:bg-muted"
				href="/login"
			>
				Masuk sebagai SR
			</Link>
		);
	const initials = displayName
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase())
		.join("");
	const triggerContents = (
		<>
			<Avatar aria-label={displayName}>
				<AvatarFallback className="bg-accent font-extrabold text-accent-foreground">
					{initials}
				</AvatarFallback>
			</Avatar>
			<span className={compact ? "sr-only" : "min-w-0 flex-1 text-left"}>
				<span className="block truncate text-subtitle">{displayName}</span>
				<span className="block truncate font-normal text-caption text-muted-foreground">
					{accountLabel}
				</span>
			</span>
			{!compact &&
				(open ? (
					<ChevronUp className="size-4 shrink-0" aria-hidden="true" />
				) : (
					<ChevronDown className="size-4 shrink-0" aria-hidden="true" />
				))}
		</>
	);
	const triggerClass = compact
		? "size-11 justify-center rounded-xl p-1.5"
		: `h-auto min-h-11 ${name ? "w-full" : "w-auto max-w-56"} justify-start gap-2.5 rounded-xl p-2 text-left`;
	const profileItem = (
		<Link
			href="/profile"
			onClick={() => {
				setOpen(false);
				onNavigate?.();
			}}
			className="focus-ring flex min-h-11 w-full items-center justify-start gap-2.5 rounded-xl px-3 text-body transition-colors hover:bg-muted"
		>
			<UserRound className="size-4" aria-hidden="true" /> Profil Saya
		</Link>
	);
	const logoutItem = (
		<Button
			variant="destructive"
			disabled={pending}
			className="min-h-11 w-full justify-start gap-2.5 rounded-lg px-3 text-body"
			onClick={signOut}
		>
			<LogOut aria-hidden="true" /> {pending ? "Memproses…" : "Keluar"}
		</Button>
	);
	const accountHeader = (
		<div className="flex min-w-0 items-center gap-3 border-border border-b px-3 py-3">
			<Avatar size="lg" aria-label={displayName}>
				<AvatarFallback>{initials}</AvatarFallback>
			</Avatar>
			<div className="min-w-0 flex-1">
				<p className="truncate text-subtitle" title={displayName}>
					{displayName}
				</p>
				<p className="truncate font-normal text-caption text-muted-foreground">
					{accountLabel}
				</p>
			</div>
		</div>
	);
	if (inline)
		return (
			<div ref={inlineRoot} className="w-full">
				<Button
					variant="ghost"
					disabled={pending}
					aria-label={`Menu akun ${displayName}`}
					aria-expanded={open}
					aria-controls="account-menu-options"
					onClick={() => setOpen(!open)}
					className={triggerClass}
				>
					{triggerContents}
				</Button>
				{open && (
					<div
						id="account-menu-options"
						className="mt-2 space-y-1 rounded-xl border border-border bg-surface p-2 shadow-sm"
					>
						{accountHeader}
						{profileItem}
						{logoutItem}
					</div>
				)}
			</div>
		);
	return (
		<DropdownMenu open={open} onOpenChange={setOpen}>
			<DropdownMenuTrigger
				disabled={pending}
				aria-label={`Menu akun ${displayName}`}
				render={<Button variant="ghost" className={triggerClass} />}
			>
				{triggerContents}
			</DropdownMenuTrigger>
			<DropdownMenuContent
				container={container}
				side={compact ? "right" : "top"}
				sideOffset={6}
				align="start"
				className="!w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover p-2 shadow-xl"
			>
				{accountHeader}
				<div className="space-y-1 pt-2">
					<DropdownMenuItem
						onClick={onNavigate}
						render={<Link href="/profile" />}
						className="min-h-11 rounded-lg px-3 text-body"
					>
						<UserRound aria-hidden="true" /> Profil Saya
					</DropdownMenuItem>
					<DropdownMenuItem
						variant="destructive"
						disabled={pending}
						onClick={signOut}
						className="min-h-11 rounded-lg px-3 text-body"
					>
						<LogOut aria-hidden="true" /> {pending ? "Memproses…" : "Keluar"}
					</DropdownMenuItem>
				</div>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
