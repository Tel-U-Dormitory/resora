"use client";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@resora/ui/components/dialog";
import { Select } from "@resora/ui/components/select";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { DashboardFixture, DashboardMetric } from "./dashboard.contracts";
import { useDashboardPreview } from "./dashboard-preview-context";

export function DashboardExportDialog({
	metric,
	fixture,
	open,
	onOpenChange,
}: {
	metric: DashboardMetric;
	fixture: DashboardFixture;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const { scenarios } = useDashboardPreview();
	const formats =
		metric.export?.formats.filter(
			(format): format is "xlsx" | "pdf" =>
				format === "xlsx" || format === "pdf",
		) ?? [];
	const [format, setFormat] = useState<"xlsx" | "pdf">(formats[0] ?? "xlsx");
	const [pending, setPending] = useState(false);
	const active = useRef<AbortController | null>(null);
	useEffect(() => () => active.current?.abort(), []);
	const changeOpen = (next: boolean) => {
		if (!next) {
			active.current?.abort();
			active.current = null;
			setPending(false);
		}
		onOpenChange(next);
	};
	const download = async () => {
		if (
			active.current ||
			!metric.period.startsAt ||
			!metric.period.endsAt ||
			!metric.export ||
			!formats.includes(format)
		)
			return;
		const controller = new AbortController();
		active.current = controller;
		setPending(true);
		try {
			const { requestDashboardExport, decodePreviewFile } = await import(
				"./dashboard-preview-export"
			);
			const file = await requestDashboardExport(
				fixture,
				{
					report: metric.export.report,
					format,
					scope: metric.scope,
					period: {
						...metric.period,
						startsAt: metric.period.startsAt,
						endsAt: metric.period.endsAt,
					},
				},
				scenarios.export,
				controller.signal,
			);
			controller.signal.throwIfAborted();
			const url = URL.createObjectURL(
				new Blob([decodePreviewFile(file.base64)], { type: file.mimeType }),
			);
			const link = document.createElement("a");
			link.href = url;
			link.download = file.fileName;
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
			toast.success(
				`Unduhan contoh ${format.toUpperCase()} dimulai (${file.rowCount} baris ringkasan). Ini data sintetis; tidak ada audit atau laporan operasional yang dibuat.`,
			);
		} catch (error) {
			if (!controller.signal.aborted)
				toast.error(
					error instanceof Error
						? error.message
						: "Contoh laporan gagal dimuat. Coba kembali.",
				);
		} finally {
			if (active.current === controller) {
				active.current = null;
				setPending(false);
			}
		}
	};
	return (
		<Dialog open={open} onOpenChange={changeOpen}>
			<DialogContent>
				<div className="space-y-5">
					<div className="flex items-start justify-between gap-3">
						<div className="space-y-2">
							<DialogTitle className="text-title">
								Ekspor contoh {metric.title.toLowerCase()}
							</DialogTitle>
							<DialogDescription className="text-body text-muted-foreground">
								Unduh file sintetis untuk meninjau format. File ini bukan
								laporan operasional dan tidak berisi data anggota nyata.
							</DialogDescription>
						</div>
						<button
							type="button"
							aria-label="Tutup dialog ekspor"
							onClick={() => changeOpen(false)}
							className="focus-ring inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-subtle text-foreground"
						>
							<X size={18} aria-hidden="true" />
						</button>
					</div>
					<dl className="space-y-3 text-body">
						<div>
							<dt className="text-muted-foreground">Jenis laporan</dt>
							<dd>Ringkasan {metric.title.toLowerCase()}</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Cakupan</dt>
							<dd>
								{metric.scope === "organization"
									? "Seluruh departemen"
									: metric.scope === "department"
										? "Departemen"
										: "Pribadi"}
							</dd>
						</div>
					</dl>
					<div className="grid gap-2 text-body">
						Periode laporan
						<Select
							aria-label="Periode laporan"
							className="w-full"
							disabled={pending}
							value={metric.period.label}
							onChange={() => {}}
						>
							<option>{metric.period.label}</option>
						</Select>
					</div>
					<p className="text-body text-muted-foreground">
						Preview hanya menyediakan periode dan cakupan yang tercantum. Filter
						departemen serta field sensitif menunggu kontrak modul sumber.
					</p>
					<div className="grid gap-2 text-body">
						Format file
						<Select
							aria-label="Format file"
							className="w-full"
							value={format}
							disabled={pending}
							onChange={(event) =>
								setFormat(event.target.value as "xlsx" | "pdf")
							}
						>
							{formats.map((item) => (
								<option key={item} value={item}>
									{item === "xlsx" ? "Excel (.xlsx)" : "PDF (.pdf)"}
								</option>
							))}
						</Select>
					</div>
					<div className="flex flex-wrap gap-3">
						<button
							type="button"
							className="focus-ring min-h-12 rounded-xl bg-primary px-4 text-subtitle text-white"
							disabled={pending || !formats.length}
							onClick={() => void download()}
						>
							{pending ? "Menyiapkan contoh…" : "Unduh contoh sintetis"}
						</button>
						<button
							type="button"
							className="focus-ring min-h-11 rounded-xl border border-border px-4 text-body"
							onClick={() => changeOpen(false)}
						>
							{pending ? "Batalkan" : "Tutup"}
						</button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
