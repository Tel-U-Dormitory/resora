"use client";

import { useQuery } from "@tanstack/react-query";
import { Copy, Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { queryErrorMessage } from "@/utils/request-error";
import { getPersonalTrpc } from "@/utils/trpc";

/**
 * Isi modal "QR identitas" di Profil. QR bersifat permanen (boleh dicetak);
 * status aktif SR/DT dicek ulang oleh server setiap kali QR di-scan.
 */
export default function IdentityQrPanel({
	userId,
	name,
}: {
	userId: string;
	name: string;
}) {
	const card = useQuery({
		...getPersonalTrpc(userId).identity.identityCard.queryOptions(),
		retry: false,
		staleTime: Number.POSITIVE_INFINITY,
		meta: { errorHandledLocally: true },
	});

	if (card.isPending)
		return (
			<div
				role="status"
				className="mx-auto aspect-square w-full max-w-64 animate-pulse rounded-2xl bg-muted"
			>
				<span className="sr-only">Memuat QR identitas…</span>
			</div>
		);

	if (card.error)
		return (
			<div className="space-y-3">
				<p role="alert" className="text-body text-destructive">
					{queryErrorMessage(card.error)}
				</p>
				<Button variant="outline" onClick={() => void card.refetch()}>
					Coba kembali
				</Button>
			</div>
		);

	const { path, qrDataUrl } = card.data;
	const url = `${window.location.origin}${path}`;
	const fileName = `qr-identitas-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;

	return (
		<div className="flex flex-col items-center gap-4 text-center">
			<div className="rounded-2xl bg-white p-3 shadow-[var(--elevation-card)]">
				{/* biome-ignore lint/performance/noImgElement: server-generated data URL */}
				<img
					src={qrDataUrl}
					alt={`QR identitas ${name}`}
					width={240}
					height={240}
					className="size-60"
				/>
			</div>
			<p className="max-w-sm text-body text-muted-foreground">
				Tunjukkan atau cetak QR ini. Siapa pun yang memindainya akan melihat
				nama, role, jabatan, gedung, dan status aktif Anda saat itu.
			</p>
			<div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
				<Button
					leftIcon={<Download aria-hidden="true" />}
					onClick={() => {
						const link = document.createElement("a");
						link.href = qrDataUrl;
						link.download = fileName;
						link.click();
					}}
				>
					Unduh QR
				</Button>
				<Button
					variant="outline"
					leftIcon={<Copy aria-hidden="true" />}
					onClick={async () => {
						try {
							await navigator.clipboard.writeText(url);
							toast.success("Link verifikasi disalin.");
						} catch {
							toast.error("Tidak dapat menyalin link.");
						}
					}}
				>
					Salin link
				</Button>
				<Button
					variant="ghost"
					leftIcon={<ExternalLink aria-hidden="true" />}
					onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
				>
					Lihat hasil scan
				</Button>
			</div>
		</div>
	);
}
