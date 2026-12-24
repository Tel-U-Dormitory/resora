"use client";

import { Dialog, type DialogPhase } from "@resora/ui/components/dialog";
import {
	isLiteModeActive,
	prefersReducedMotion,
	RS_DURATION_MS,
} from "@resora/ui/motion";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "@/lib/navigasi";
import { lepaskanSebelumKeluar } from "@/lib/notifikasi";
import { notify } from "@/lib/notify";
import { clearClientCache } from "@/utils/trpc";

export interface LogoutDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onBeforeRedirect?: () => void;
}

function delay(ms: number): Promise<void> {
	return new Promise((resolve) => {
		window.setTimeout(resolve, ms);
	});
}

/**
 * EISD-aligned animated logout confirmation modal with peeking RESORA mascot,
 * loading progress track, farewell beat, and smooth exit before route redirect.
 */
export function LogoutDialog({
	open,
	onOpenChange,
	onBeforeRedirect,
}: LogoutDialogProps) {
	const router = useRouter();
	const { refetch } = useAccess();
	const [phase, setPhase] = React.useState<DialogPhase>("confirm");
	const activeRef = React.useRef(true);
	React.useEffect(() => {
		activeRef.current = true;
		return () => {
			activeRef.current = false;
		};
	}, []);
	React.useEffect(() => {
		if (open) {
			setPhase("confirm");
		}
	}, [open]);
	async function handleSignOut() {
		if (phase !== "confirm") return;
		const instant = isLiteModeActive() || prefersReducedMotion();
		setPhase("loading");
		try {
			await Promise.all([
				authClient.signOut(),
				instant ? Promise.resolve() : delay(RS_DURATION_MS.enter),
			]);
			if (!activeRef.current) return;
			void lepaskanSebelumKeluar();
			clearClientCache();
			setPhase("done");
			if (!instant) {
				await delay(RS_DURATION_MS.theme);
				if (!activeRef.current) return;
			}
			onOpenChange(false);
			if (!instant) {
				await delay(RS_DURATION_MS.exit);
				if (!activeRef.current) return;
			}
			onBeforeRedirect?.();
			await refetch();
			router.replace("/masuk");
		} catch {
			if (!activeRef.current) return;
			setPhase("confirm");
			notify.error("Belum berhasil keluar. Cek koneksimu, lalu coba lagi.");
		}
	}
	return (
		<Dialog
			open={open}
			onOpenChange={onOpenChange}
			mascotSrc="/assets/logout-mascot.webp"
			tag="Akun"
			title="Mau keluar?"
			description="Nanti masuk lagi pakai NIM atau username, ya. Galih nungguin."
			cancelLabel="Batal"
			confirmLabel="Keluar"
			confirmTone="primary"
			phase={phase}
			loadingTitle="Keluar dari akun…"
			doneTag="Sampai jumpa!"
			doneTitle="Dadah! Sampai ketemu lagi."
			doneDescription="Mengalihkan ke halaman masuk…"
			onConfirm={handleSignOut}
		/>
	);
}
