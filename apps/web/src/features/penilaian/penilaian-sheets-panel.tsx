"use client";

import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ExternalLink,
	Eye,
	FileSpreadsheet,
	Link2,
	RefreshCw,
	Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ListMessage, ListSkeleton, StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	CompactList,
	CompactRow,
	FieldGroup,
	PenilaianCallout,
	PenilaianSection,
	PenilaianStack,
	PenilaianSurface,
} from "./penilaian-shared";
import { penilaianErrorMessage } from "./penilaian-ui";

export function PenilaianSheetsPanel({
	evaluationPeriodId,
	periodStatus,
}: {
	evaluationPeriodId: string;
	periodStatus: "OPEN" | "FINAL" | "REVISING";
}) {
	const queryClient = useQueryClient();
	const isLocked = periodStatus === "FINAL";

	const sourcesQuery = useQuery({
		...trpc.penilaian.listSheetSources.queryOptions({ evaluationPeriodId }),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const [label, setLabel] = useState("");
	const [spreadsheetUrl, setSpreadsheetUrl] = useState("");
	const [sourceType, setSourceType] = useState<
		"SR_MABA" | "EXTERNAL_ASUS_DITMAWA"
	>("SR_MABA");
	const [cycleNumber, setCycleNumber] = useState("1");
	const [respondentKeyColumn, setRespondentKeyColumn] =
		useState("respondent_id");
	const [defaultRespondentRole, setDefaultRespondentRole] = useState<
		"SR" | "MABA" | "ASUS" | "DITMAWA"
	>("MABA");
	const [targetNimColumn, setTargetNimColumn] = useState("target_nim");
	const [buildingCodeColumn, setBuildingCodeColumn] = useState("building_code");
	const [commentColumn, setCommentColumn] = useState("comment");
	const [questionColsText, setQuestionColsText] = useState("");

	const [previewData, setPreviewData] = useState<{
		sourceId: string;
		label: string;
		headers: string[];
		totalRows: number;
		validCount: number;
		duplicateCount: number;
		invalidCount: number;
		rows: Array<{
			rowNumber: number;
			status: "VALID" | "INVALID" | "DUPLICATE";
			targetNim: string;
			targetName: string | null;
			respondentRole: string;
			totalScore: number | null;
			errors: string[];
		}>;
	} | null>(null);

	const upsertSource = useMutation({
		...trpc.penilaian.upsertSheetSource.mutationOptions(),
		onSuccess: () => {
			toast.success("Tautan Google Spreadsheet berhasil disimpan.");
			setLabel("");
			setSpreadsheetUrl("");
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const deleteSource = useMutation({
		...trpc.penilaian.deleteSheetSource.mutationOptions(),
		onSuccess: () => {
			toast.success("Sumber Google Spreadsheet dihapus.");
			setPreviewData(null);
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const previewSource = useMutation({
		...trpc.penilaian.previewSheetSource.mutationOptions(),
		onSuccess: (res) => {
			setPreviewData(res);
			toast.success(
				`Pratinjau selesai: ${res.validCount} valid, ${res.duplicateCount} duplikat, ${res.invalidCount} tidak valid.`,
			);
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const syncSource = useMutation({
		...trpc.penilaian.syncSheetSource.mutationOptions(),
		onSuccess: (res) => {
			toast.success(
				`Sinkronisasi "${res.label}" selesai: ${res.insertedCount} respons baru disimpan (${res.duplicateCount} duplikat dilewati).`,
			);
			setPreviewData(null);
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const handleSaveSource = () => {
		const questionColumns = questionColsText
			.split(",")
			.map((s) => s.trim())
			.filter(Boolean);
		upsertSource.mutate({
			evaluationPeriodId,
			sourceType,
			cycleNumber: Math.max(1, Number(cycleNumber) || 1),
			label: label.trim(),
			spreadsheetUrl: spreadsheetUrl.trim(),
			columnMapping: {
				respondentKeyColumn: respondentKeyColumn.trim(),
				respondentRoleColumn: null,
				defaultRespondentRole,
				targetNimColumn: targetNimColumn.trim(),
				buildingCodeColumn:
					sourceType === "SR_MABA" ? buildingCodeColumn.trim() || null : null,
				questionColumns,
				commentColumn: commentColumn.trim() || null,
			},
			isActive: true,
		});
	};

	return (
		<PenilaianStack>
			<PenilaianCallout tone="info">
				Sambungkan tautan Google Spreadsheet hasil Google Form (Maba / ASUS /
				Ditmawa) sebagai sumber data sekunder <strong>read-only</strong>.
				Pastikan akses Spreadsheet disetel ke{" "}
				<em>"Siapa saja yang memiliki tautan dapat melihat (Viewer)"</em>.
			</PenilaianCallout>

			{/* Form tambah tautan Spreadsheet */}
			<PenilaianSection
				mobileCollapsible
				title="Tautkan Google Spreadsheet Baru"
				description="HCO dapat mengonfigurasi URL Spreadsheet kustom dan pemetaan kolom agar langsung terbaca oleh RESORA."
			>
				<PenilaianSurface>
					<div className="grid gap-3 sm:grid-cols-2">
						<FieldGroup label="Nama Sumber">
							<Input
								placeholder="Mis. GForm Maba Gedung A — Triwulan I"
								disabled={isLocked}
								value={label}
								onChange={(e) => setLabel(e.target.value)}
							/>
						</FieldGroup>
						<FieldGroup label="Komponen Penilaian">
							<Select
								disabled={isLocked}
								value={sourceType}
								onChange={(e) => {
									const next = e.target.value as typeof sourceType;
									setSourceType(next);
									setDefaultRespondentRole(
										next === "SR_MABA" ? "MABA" : "ASUS",
									);
								}}
							>
								<option value="SR_MABA">GForm SR & Maba (20 soal · 50%)</option>
								<option value="EXTERNAL_ASUS_DITMAWA">
									Eksternal ASUS & Ditmawa (10 soal · Terpisah)
								</option>
							</Select>
						</FieldGroup>
						<FieldGroup
							label="URL Google Spreadsheet"
							className="sm:col-span-2"
						>
							<Input
								placeholder="https://docs.google.com/spreadsheets/d/.../edit#gid=0"
								disabled={isLocked}
								value={spreadsheetUrl}
								onChange={(e) => setSpreadsheetUrl(e.target.value)}
							/>
						</FieldGroup>
						<FieldGroup label="Peran Responden Default">
							<Select
								disabled={isLocked}
								value={defaultRespondentRole}
								onChange={(e) =>
									setDefaultRespondentRole(
										e.target.value as typeof defaultRespondentRole,
									)
								}
							>
								{sourceType === "SR_MABA" ? (
									<>
										<option value="MABA">Maba / Penghuni Asrama</option>
										<option value="SR">Sesama SR</option>
									</>
								) : (
									<>
										<option value="ASUS">ASUS (Asrama)</option>
										<option value="DITMAWA">Ditmawa</option>
									</>
								)}
							</Select>
						</FieldGroup>
						<FieldGroup label="Siklus Ke-">
							<Input
								type="number"
								min={1}
								max={12}
								disabled={isLocked}
								value={cycleNumber}
								onChange={(e) => setCycleNumber(e.target.value)}
							/>
						</FieldGroup>
					</div>

					<details className="mt-4 rounded-xl border border-border/60 bg-muted/20 p-3">
						<summary className="cursor-pointer font-medium text-body">
							Pemetaan Nama Kolom Spreadsheet (Opsional — default:
							respondent_id, target_nim, building_code, q1..q20)
						</summary>
						<div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
							<FieldGroup label="Kolom ID/NIM Responden">
								<Input
									disabled={isLocked}
									value={respondentKeyColumn}
									onChange={(e) => setRespondentKeyColumn(e.target.value)}
								/>
							</FieldGroup>
							<FieldGroup label="Kolom NIM SR Target">
								<Input
									disabled={isLocked}
									value={targetNimColumn}
									onChange={(e) => setTargetNimColumn(e.target.value)}
								/>
							</FieldGroup>
							{sourceType === "SR_MABA" && (
								<FieldGroup label="Kolom Kode Gedung">
									<Input
										disabled={isLocked}
										value={buildingCodeColumn}
										onChange={(e) => setBuildingCodeColumn(e.target.value)}
									/>
								</FieldGroup>
							)}
							<FieldGroup label="Kolom Komentar (Opsional)">
								<Input
									disabled={isLocked}
									value={commentColumn}
									onChange={(e) => setCommentColumn(e.target.value)}
								/>
							</FieldGroup>
							<FieldGroup
								label="Daftar Kolom Pertanyaan (pisahkan koma, kosongkan untuk auto q1..q20)"
								className="sm:col-span-2 lg:col-span-4"
							>
								<Input
									placeholder="Kosongkan untuk deteksi otomatis kolom q1, q2, ... atau masukkan nama header dipisah koma"
									disabled={isLocked}
									value={questionColsText}
									onChange={(e) => setQuestionColsText(e.target.value)}
								/>
							</FieldGroup>
						</div>
					</details>

					<div className="mt-4 flex justify-end">
						<Button
							type="button"
							size="sm"
							loading={upsertSource.isPending}
							disabled={isLocked || !label.trim() || !spreadsheetUrl.trim()}
							leftIcon={<Link2 className="size-4" aria-hidden="true" />}
							onClick={handleSaveSource}
						>
							Simpan Tautan Spreadsheet
						</Button>
					</div>
				</PenilaianSurface>
			</PenilaianSection>

			{/* Daftar sumber Spreadsheet terhubung */}
			<PenilaianSection
				title="Sumber Spreadsheet Terhubung"
				description="Klik Pratinjau untuk memeriksa validitas baris sebelum sinkronisasi ke rekap nilai."
			>
				{sourcesQuery.isLoading ? (
					<ListSkeleton rows={3} label="Memuat daftar Spreadsheet…" />
				) : sourcesQuery.error ? (
					<ListMessage
						tone="danger"
						title="Gagal memuat daftar Spreadsheet"
						description={penilaianErrorMessage(sourcesQuery.error)}
					/>
				) : (sourcesQuery.data?.length ?? 0) === 0 ? (
					<ListMessage
						icon={<FileSpreadsheet aria-hidden="true" />}
						title="Belum ada Google Spreadsheet terhubung"
						description="Tambahkan URL Google Spreadsheet di atas untuk membaca respons Google Form secara read-only."
					/>
				) : (
					<div className="space-y-3">
						{(sourcesQuery.data ?? []).map((src) => {
							const summary = src.lastSyncSummary as {
								insertedCount?: number;
								duplicateCount?: number;
								invalidCount?: number;
								error?: string;
							} | null;
							return (
								<PenilaianSurface key={src.id}>
									<div className="flex flex-wrap items-start justify-between gap-3">
										<div className="min-w-0 space-y-1">
											<div className="flex flex-wrap items-center gap-2">
												<span className="font-semibold text-body text-foreground">
													{src.label}
												</span>
												<StatusDot
													tone={
														src.sourceType === "SR_MABA" ? "primary" : "info"
													}
												>
													{src.sourceType === "SR_MABA"
														? "SR & Maba (50%)"
														: "Eksternal ASUS/Ditmawa"}
												</StatusDot>
												<StatusDot
													tone={
														src.lastSyncStatus === "SUCCESS"
															? "success"
															: src.lastSyncStatus === "FAILED"
																? "danger"
																: "neutral"
													}
												>
													{src.lastSyncStatus === "SUCCESS"
														? "Tersinkron"
														: src.lastSyncStatus === "FAILED"
															? "Gagal sinkron"
															: "Belum disinkron"}
												</StatusDot>
											</div>
											<a
												href={src.spreadsheetUrl}
												target="_blank"
												rel="noreferrer"
												className="inline-flex items-center gap-1 text-caption text-primary hover:underline"
											>
												<span>Buka Spreadsheet asli</span>
												<ExternalLink className="size-3" aria-hidden="true" />
											</a>
											{summary && (
												<p className="text-caption text-muted-foreground">
													{summary.error
														? `Terakhir gagal: ${summary.error}`
														: `Sinkronisasi terakhir: ${summary.insertedCount ?? 0} masuk · ${summary.duplicateCount ?? 0} duplikat · ${summary.invalidCount ?? 0} tidak valid`}
												</p>
											)}
										</div>
										<div className="flex flex-wrap items-center gap-2 max-md:w-full max-md:[&>*:last-child]:min-w-11 max-md:[&>*:not(:last-child)]:flex-1 max-md:[&>*]:min-h-11">
											<Button
												type="button"
												size="sm"
												variant="outline"
												loading={
													previewSource.isPending &&
													previewSource.variables?.sheetSourceId === src.id
												}
												leftIcon={
													<Eye className="size-3.5" aria-hidden="true" />
												}
												onClick={() =>
													previewSource.mutate({
														sheetSourceId: src.id,
														maxPreviewRows: 50,
													})
												}
											>
												Pratinjau
											</Button>
											<Button
												type="button"
												size="sm"
												disabled={isLocked}
												loading={
													syncSource.isPending &&
													syncSource.variables?.sheetSourceId === src.id
												}
												leftIcon={
													<RefreshCw className="size-3.5" aria-hidden="true" />
												}
												onClick={() =>
													syncSource.mutate({
														sheetSourceId: src.id,
														skipDuplicates: true,
													})
												}
											>
												Sinkronkan
											</Button>
											<Button
												type="button"
												size="icon-sm"
												variant="ghost"
												className="max-md:size-11"
												aria-label={`Hapus ${src.label}`}
												disabled={isLocked}
												loading={
													deleteSource.isPending &&
													deleteSource.variables?.sheetSourceId === src.id
												}
												onClick={() =>
													deleteSource.mutate({ sheetSourceId: src.id })
												}
											>
												<Trash2 className="size-4 text-destructive" />
											</Button>
										</div>
									</div>
								</PenilaianSurface>
							);
						})}
					</div>
				)}
			</PenilaianSection>

			{/* Pratinjau Read-Only */}
			{previewData && (
				<PenilaianSection
					title={`Pratinjau Read-Only: ${previewData.label}`}
					description={`Total ${previewData.totalRows} baris · ${previewData.validCount} valid · ${previewData.duplicateCount} duplikat · ${previewData.invalidCount} tidak valid`}
				>
					<PenilaianSurface>
						<CompactList
							label="Baris pratinjau Spreadsheet"
							className="-mx-3.5 -my-3.5 md:hidden"
						>
							{previewData.rows.map((row) => (
								<CompactRow
									key={row.rowNumber}
									title={row.targetName ?? row.targetNim}
									supporting={`#${row.rowNumber}${row.targetName ? ` · ${row.targetNim}` : ""} · ${row.respondentRole} · Skor ${row.totalScore ?? "—"}${row.errors.length > 0 ? ` · ${row.errors.join("; ")}` : ""}`}
									trailing={
										<StatusDot
											tone={
												row.status === "VALID"
													? "success"
													: row.status === "DUPLICATE"
														? "warning"
														: "danger"
											}
										>
											{row.status}
										</StatusDot>
									}
								/>
							))}
						</CompactList>
						<div className="hidden overflow-x-auto md:block">
							<table className="w-full text-left text-caption">
								<thead>
									<tr className="border-border/60 border-b text-muted-foreground">
										<th className="px-2 py-2">Baris</th>
										<th className="px-2 py-2">Status</th>
										<th className="px-2 py-2">Target SR</th>
										<th className="px-2 py-2">Peran</th>
										<th className="px-2 py-2">Skor</th>
										<th className="px-2 py-2">Catatan</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border/40">
									{previewData.rows.map((row) => (
										<tr key={row.rowNumber}>
											<td className="px-2 py-2 font-mono">{row.rowNumber}</td>
											<td className="px-2 py-2">
												<StatusDot
													tone={
														row.status === "VALID"
															? "success"
															: row.status === "DUPLICATE"
																? "warning"
																: "danger"
													}
												>
													{row.status}
												</StatusDot>
											</td>
											<td className="px-2 py-2">
												{row.targetName
													? `${row.targetName} (${row.targetNim})`
													: row.targetNim}
											</td>
											<td className="px-2 py-2">{row.respondentRole}</td>
											<td className="px-2 py-2 font-mono">
												{row.totalScore ?? "—"}
											</td>
											<td className="px-2 py-2 text-muted-foreground">
												{row.errors.length > 0 ? row.errors.join("; ") : "OK"}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</PenilaianSurface>
				</PenilaianSection>
			)}
		</PenilaianStack>
	);
}
