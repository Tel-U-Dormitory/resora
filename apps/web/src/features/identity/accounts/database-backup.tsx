"use client";

import { ChevronDown, Database, Download } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getServerUrl } from "@/utils/server-url";

export default function DatabaseBackup() {
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	const [failed, setFailed] = useState(false);
	async function download() {
		setBusy(true);
		setMessage("");
		setFailed(false);
		try {
			const response = await fetch(
				`${getServerUrl(process.env.NEXT_PUBLIC_SERVER_URL)}/api/admin/database-backup`,
				{
					method: "POST",
					credentials: "include",
					cache: "no-store",
				},
			);
			if (!response.ok) {
				setFailed(true);
				setMessage(
					response.status === 409
						? "Backup lain sedang berjalan. Tunggu hingga selesai."
						: response.status === 401 || response.status === 403
							? "Akses ditolak. Masuk kembali dengan akun SUPERADMIN yang aktif."
							: "Backup belum tersedia atau gagal dibuat. Hubungi pengelola server dan coba kembali.",
				);
				return;
			}
			const filename =
				/filename="(resora-[\dTZ-]+\.dump)"/.exec(
					response.headers.get("content-disposition") ?? "",
				)?.[1] ?? "resora-backup.dump";
			const blob = await response.blob();
			if (!blob.size) throw new Error("Empty backup");
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = filename;
			document.body.append(link);
			link.click();
			link.remove();
			setTimeout(() => URL.revokeObjectURL(url), 60_000);
			setMessage(
				"File siap diunduh. Pastikan unduhan selesai dan simpan di tempat yang aman.",
			);
		} catch {
			setFailed(true);
			setMessage("Unduhan gagal. Periksa koneksi lalu coba kembali.");
		} finally {
			setBusy(false);
		}
	}
	return (
		<Card>
			<details className="group">
				<summary className="focus-ring flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-4 font-semibold text-sm sm:p-5">
					<span className="flex items-center gap-2.5">
						<Database
							size={16}
							aria-hidden="true"
							className="text-muted-foreground"
						/>
						<span>Backup database</span>
					</span>
					<ChevronDown
						size={16}
						aria-hidden="true"
						className="shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180"
					/>
				</summary>
				<CardContent className="space-y-3 border-border border-t pt-4">
					<p className="text-muted-foreground text-sm">
						Unduh seluruh data RESORA untuk pemulihan manual. File memuat data
						pribadi dan informasi autentikasi; simpan dengan aman dan jangan
						bagikan.
					</p>
					<Button
						variant="outline"
						leftIcon={<Download size={15} aria-hidden="true" />}
						onClick={download}
						disabled={busy}
						loading={busy}
					>
						{busy ? "Menyiapkan backup…" : "Unduh backup data"}
					</Button>
					{message && (
						<p
							role={failed ? "alert" : "status"}
							className={
								failed
									? "text-destructive text-sm"
									: "text-muted-foreground text-sm"
							}
						>
							{message}
						</p>
					)}
				</CardContent>
			</details>
		</Card>
	);
}
