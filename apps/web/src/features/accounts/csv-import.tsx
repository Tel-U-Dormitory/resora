"use client";

import { UploadSimple } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { adminErrorMessage } from "@/lib/admin-errors";
import { downloadCsv } from "@/lib/download";
import { trpc } from "@/utils/trpc";

type Parsed = Record<string, string>;

type Result = {
	nim: string;
	name: string;
	ok: boolean;
	password?: string;
	error?: string;
};

const COLUMNS = ["nim", "name", "email", "department", "position", "building"];

const MAX_ROWS = 300;

/** Parser CSV RFC 4180 sederhana (kutip ganda, koma, baris baru dalam kutip). */
export function parseCsv(text: string): string[][] {
	const rows: string[][] = [];
	let row: string[] = [];
	let cell = "";
	let quoted = false;
	const src = text.replace(/^﻿/, "");
	for (let i = 0; i < src.length; i++) {
		const ch = src[i];
		if (quoted) {
			if (ch === '"' && src[i + 1] === '"') {
				cell += '"';
				i++;
			} else if (ch === '"') quoted = false;
			else cell += ch;
		} else if (ch === '"') quoted = true;
		else if (ch === ",") {
			row.push(cell);
			cell = "";
		} else if (ch === "\n" || ch === "\r") {
			if (ch === "\r" && src[i + 1] === "\n") i++;
			row.push(cell);
			cell = "";
			if (row.some((c) => c.trim())) rows.push(row);
			row = [];
		} else cell += ch;
	}
	row.push(cell);
	if (row.some((c) => c.trim())) rows.push(row);
	return rows;
}

/** Buat banyak akun SR dari CSV; kata sandi sementara diunduh sebagai CSV hasil. */
export function CsvImportSheet({
	open,
	onClose,
	periodId,
}: {
	open: boolean;
	onClose: () => void;
	periodId?: string;
}) {
	const queryClient = useQueryClient();
	const create = useMutation(trpc.identity.createAccount.mutationOptions());
	const [rows, setRows] = React.useState<Parsed[]>([]);
	const [problem, setProblem] = React.useState<string | null>(null);
	const [results, setResults] = React.useState<Result[] | null>(null);
	const [running, setRunning] = React.useState(false);
	React.useEffect(() => {
		if (open) {
			setRows([]);
			setProblem(null);
			setResults(null);
		}
	}, [open]);
	async function onFile(file: File | undefined) {
		setResults(null);
		setProblem(null);
		setRows([]);
		if (!file) return;
		if (file.size > 5 * 1024 * 1024)
			return setProblem("Berkasnya kegedean. Maksimal 5 MB, ya.");
		const table = parseCsv(await file.text());
		const header = (table[0] ?? []).map((h) => h.trim().toLowerCase());
		const missing = COLUMNS.filter((c) => !header.includes(c));
		if (missing.length)
			return setProblem(`Kolom wajib belum ada: ${missing.join(", ")}.`);
		const body = table.slice(1);
		if (body.length === 0)
			return setProblem("Berkasnya kosong, belum ada baris data.");
		if (body.length > MAX_ROWS)
			return setProblem(`Maksimal ${MAX_ROWS} baris per berkas.`);
		setRows(
			body.map((cells) =>
				Object.fromEntries(header.map((h, i) => [h, (cells[i] ?? "").trim()])),
			),
		);
	}
	async function run() {
		setRunning(true);
		const out: Result[] = [];
		for (const r of rows) {
			try {
				const created = await create.mutateAsync({
					name: r.name ?? "",
					nim: r.nim ?? "",
					email: r.email ?? "",
					departmentCode: r.department ?? "",
					positionCode: r.position ?? "",
					buildingCode: r.building ?? "",
					...(periodId ? { periodId } : {}),
				});
				out.push({
					nim: created.nim,
					name: created.name,
					ok: true,
					password: created.temporaryPassword,
				});
			} catch (err) {
				out.push({
					nim: r.nim ?? "",
					name: r.name ?? "",
					ok: false,
					error: adminErrorMessage(err, "Data baris ini tidak valid."),
				});
			}
		}
		setResults(out);
		setRunning(false);
		await queryClient.invalidateQueries();
	}
	const okCount = results?.filter((r) => r.ok).length ?? 0;
	return (
		<Sheet
			open={open}
			onOpenChange={(next) => !next && !running && onClose()}
			side="right"
			title="Impor akun dari CSV"
			description={`Kolom: ${COLUMNS.join(", ")}. Maksimal ${MAX_ROWS} baris.`}
			footer={
				results ? (
					<>
						<Button
							variant="secondary"
							disabled={okCount === 0}
							onClick={() =>
								downloadCsv(
									"akun-baru.csv",
									`nim,nama,kata_sandi_sementara\n${results
										.filter((r) => r.ok)
										.map(
											(r) =>
												`${r.nim},"${r.name.replaceAll('"', '""')}",${r.password}`,
										)
										.join("\n")}\n`,
								)
							}
						>
							Unduh kata sandi
						</Button>
						<Button variant="primary" onClick={onClose}>
							Selesai
						</Button>
					</>
				) : (
					<>
						<Button variant="secondary" onClick={onClose} disabled={running}>
							Batal
						</Button>
						<Button
							variant="primary"
							disabled={rows.length === 0}
							loading={running}
							loadingLabel="Membuat akun…"
							onClick={() => void run()}
						>
							{rows.length ? `Buat ${rows.length} akun` : "Buat akun"}
						</Button>
					</>
				)
			}
		>
			<div className="flex flex-col gap-4" data-testid="csv-import">
				{!results && (
					<>
						<label className="grid cursor-pointer gap-2 rounded-rs-lg border border-[var(--rs-line)] border-dashed p-5 text-center">
							<UploadSimple
								size={28}
								className="mx-auto text-[var(--rs-ink-muted)]"
							/>
							<span className="rs-text-item text-[var(--rs-ink)]">
								Pilih berkas .csv
							</span>
							<input
								data-testid="csv-input"
								type="file"
								accept=".csv,text/csv"
								className="sr-only"
								onChange={(e) => void onFile(e.target.files?.[0])}
							/>
						</label>
						{problem && (
							<p
								role="alert"
								className="rs-text-meta text-[var(--rs-danger-ink)]"
							>
								{problem}
							</p>
						)}
						{rows.length > 0 && (
							<p
								className="rs-text-support text-[var(--rs-ink-muted)]"
								data-testid="csv-count"
							>
								{rows.length}
								{" baris siap dibuat."}
							</p>
						)}
					</>
				)}
				{results && (
					<div className="grid grid-cols-1 gap-2" data-testid="csv-results">
						<p className="rs-text-support text-[var(--rs-ink)]">
							{okCount}
							{" berhasil, "}
							{results.length - okCount}
							{
								" gagal. Unduh kata sandi sementara sekarang; tidak akan tampil lagi."
							}
						</p>
						{results.map((r) => (
							<div
								key={r.nim}
								className="flex items-center justify-between gap-2 border-[var(--rs-line)] border-b py-2"
							>
								<span className="rs-text-item min-w-0 truncate">
									{r.name}
									{" · "}
									{r.nim}
								</span>
								{r.ok ? (
									<Badge tone="success">Dibuat</Badge>
								) : (
									<span className="rs-text-meta text-[var(--rs-danger-ink)]">
										{r.error}
									</span>
								)}
							</div>
						))}
					</div>
				)}
			</div>
		</Sheet>
	);
}
