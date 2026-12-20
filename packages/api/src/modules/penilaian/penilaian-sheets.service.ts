import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import {
	type EvaluationSheetColumnMapping,
	evaluationAudits,
	evaluationGformResponses,
	evaluationPeriods,
	evaluationSheetSources,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { and, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import {
	canManageManualEvaluation,
	getLiveOperationalIdentity,
	readOperationalIdentity,
	readSrPeriodEvaluationRoster,
} from "../identity/identity.public";
import {
	deleteSheetSourceSchema,
	evaluationPeriodIdSchema,
	previewSheetSourceSchema,
	syncSheetSourceSchema,
	upsertSheetSourceSchema,
} from "./penilaian.contracts";
import { invalidatePeriodRecapCache } from "./penilaian-cache";
import { evaluateGformBatch } from "./penilaian-import.service";
import {
	canManagePeriodGovernance,
	canManageRoutineEvaluation,
	canViewCommentsAndEvaluatorIdentity,
} from "./penilaian-policy";

const MAX_SHEET_BYTES = 5 * 1024 * 1024;
const SHEET_FETCH_TIMEOUT_MS = 10_000;
const ALLOWED_REDIRECT_HOSTS = [
	"docs.google.com",
	"drive.google.com",
	"googleusercontent.com",
];

function fail(
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

export function parseGoogleSheetUrl(rawUrl: string): {
	normalizedUrl: string;
	spreadsheetId: string;
	sheetGid: string | null;
	exportCsvUrl: string;
} {
	let parsed: URL;
	try {
		parsed = new URL(rawUrl.trim());
	} catch {
		fail("BAD_REQUEST", "GOOGLE_SHEET_URL_INVALID");
	}
	if (parsed.protocol !== "https:" || parsed.hostname !== "docs.google.com") {
		fail("BAD_REQUEST", "GOOGLE_SHEET_URL_DOMAIN_NOT_ALLOWED");
	}
	const match = parsed.pathname.match(
		/^\/spreadsheets\/d\/([A-Za-z0-9_-]{10,128})(?:\/|$)/,
	);
	const spreadsheetId = match?.[1];
	if (!spreadsheetId) {
		fail("BAD_REQUEST", "GOOGLE_SHEET_ID_NOT_FOUND");
	}
	const gidFromQuery = parsed.searchParams.get("gid");
	const gidFromHash = parsed.hash.match(/gid=(\d+)/)?.[1] ?? null;
	const rawGid = gidFromQuery ?? gidFromHash;
	const sheetGid = rawGid && /^\d+$/.test(rawGid) ? rawGid : null;
	const exportCsvUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv${sheetGid ? `&gid=${sheetGid}` : ""}`;
	const normalizedUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit${sheetGid ? `#gid=${sheetGid}` : ""}`;
	return { normalizedUrl, spreadsheetId, sheetGid, exportCsvUrl };
}

function isAllowedGoogleHost(hostname: string) {
	const lower = hostname.toLowerCase();
	return ALLOWED_REDIRECT_HOSTS.some(
		(allowed) => lower === allowed || lower.endsWith(`.${allowed}`),
	);
}

/** RFC-4180 CSV parser supporting quoted commas, newlines, and escaped double quotes. */
export function parseCsvTable(csvText: string): {
	headers: string[];
	rows: string[][];
} {
	const cleaned = csvText.replace(/^\uFEFF/, "");
	const records: string[][] = [];
	let currentRow: string[] = [];
	let currentField = "";
	let inQuotes = false;

	for (let i = 0; i < cleaned.length; i++) {
		const ch = cleaned[i]!;
		const next = cleaned[i + 1];
		if (inQuotes) {
			if (ch === '"' && next === '"') {
				currentField += '"';
				i++;
			} else if (ch === '"') {
				inQuotes = false;
			} else {
				currentField += ch;
			}
			continue;
		}
		if (ch === '"') {
			inQuotes = true;
		} else if (ch === ",") {
			currentRow.push(currentField.trim());
			currentField = "";
		} else if (ch === "\r" && next === "\n") {
			currentRow.push(currentField.trim());
			records.push(currentRow);
			currentRow = [];
			currentField = "";
			i++;
		} else if (ch === "\n" || ch === "\r") {
			currentRow.push(currentField.trim());
			records.push(currentRow);
			currentRow = [];
			currentField = "";
		} else {
			currentField += ch;
		}
	}
	if (currentField.length > 0 || currentRow.length > 0) {
		currentRow.push(currentField.trim());
		records.push(currentRow);
	}

	const nonEmpty = records.filter((row) => row.some((cell) => cell.length > 0));
	if (nonEmpty.length === 0) return { headers: [], rows: [] };
	const [headers, ...rows] = nonEmpty;
	return { headers: headers ?? [], rows };
}

function resolveColumnIndex(headers: string[], ref: string | null | undefined) {
	if (!ref) return -1;
	const trimmed = ref.trim();
	if (!trimmed) return -1;
	const exact = headers.findIndex(
		(h) => h.trim().toLowerCase() === trimmed.toLowerCase(),
	);
	if (exact >= 0) return exact;
	if (/^\d+$/.test(trimmed)) {
		const oneBased = Number(trimmed) - 1;
		if (oneBased >= 0 && oneBased < headers.length) return oneBased;
	}
	return -1;
}

export function mapSheetTableToGformRows(params: {
	headers: string[];
	rows: string[][];
	mapping: EvaluationSheetColumnMapping;
	sourceType: "SR_MABA" | "EXTERNAL_ASUS_DITMAWA";
}) {
	const { headers, rows, mapping, sourceType } = params;
	const expectedQuestions = sourceType === "SR_MABA" ? 20 : 10;
	const respondentIdx = resolveColumnIndex(
		headers,
		mapping.respondentKeyColumn,
	);
	const roleIdx = resolveColumnIndex(headers, mapping.respondentRoleColumn);
	const targetIdx = resolveColumnIndex(headers, mapping.targetNimColumn);
	const buildingIdx = resolveColumnIndex(headers, mapping.buildingCodeColumn);
	const commentIdx = resolveColumnIndex(headers, mapping.commentColumn);

	const questionIndices = mapping.questionColumns
		.map((col) => resolveColumnIndex(headers, col))
		.filter((idx) => idx >= 0);

	// Auto-detect q1..q20 / q1..q10 if explicit question columns are empty.
	if (questionIndices.length === 0) {
		for (let q = 1; q <= expectedQuestions; q++) {
			const idx = resolveColumnIndex(headers, `q${q}`);
			if (idx >= 0) questionIndices.push(idx);
		}
	}

	return rows.map((cells, idx) => {
		const rawRole =
			roleIdx >= 0 && cells[roleIdx]
				? cells[roleIdx]!.trim().toUpperCase()
				: mapping.defaultRespondentRole;
		const respondentRole = (
			["SR", "MABA", "ASUS", "DITMAWA"].includes(rawRole)
				? rawRole
				: mapping.defaultRespondentRole
		) as "SR" | "MABA" | "ASUS" | "DITMAWA";

		const answers = questionIndices.map((qIdx) => {
			const raw = cells[qIdx] ?? "";
			const num = Number(raw);
			return Number.isFinite(num) ? num : Number.NaN;
		});

		return {
			rowNumber: idx + 2,
			respondentKey: respondentIdx >= 0 ? (cells[respondentIdx] ?? "") : "",
			respondentRole,
			targetNim: targetIdx >= 0 ? (cells[targetIdx] ?? "") : "",
			buildingCode:
				buildingIdx >= 0 && cells[buildingIdx] ? cells[buildingIdx]! : null,
			answers,
			comment: commentIdx >= 0 && cells[commentIdx] ? cells[commentIdx]! : null,
		};
	});
}

export async function fetchGoogleSheetCsv(
	exportCsvUrl: string,
	fetchImpl: typeof fetch = fetch,
): Promise<string> {
	let currentUrl = exportCsvUrl;
	for (let hop = 0; hop < 4; hop++) {
		const parsed = new URL(currentUrl);
		if (parsed.protocol !== "https:" || !isAllowedGoogleHost(parsed.hostname)) {
			fail("BAD_REQUEST", "GOOGLE_SHEET_REDIRECT_NOT_ALLOWED");
		}
		const response = await fetchImpl(currentUrl, {
			method: "GET",
			redirect: "manual",
			signal: AbortSignal.timeout(SHEET_FETCH_TIMEOUT_MS),
			headers: { Accept: "text/csv,text/plain;q=0.9,*/*;q=0.1" },
		});
		if (response.status >= 300 && response.status < 400) {
			const location = response.headers.get("location");
			if (!location) fail("BAD_REQUEST", "GOOGLE_SHEET_FETCH_FAILED");
			currentUrl = new URL(location, currentUrl).toString();
			continue;
		}
		if (!response.ok) {
			fail("BAD_REQUEST", "GOOGLE_SHEET_NOT_PUBLIC_OR_ACCESSIBLE");
		}
		const contentType = response.headers.get("content-type") ?? "";
		if (contentType.includes("text/html")) {
			fail("BAD_REQUEST", "GOOGLE_SHEET_NOT_PUBLIC_OR_ACCESSIBLE");
		}
		const text = await response.text();
		if (Buffer.byteLength(text, "utf8") > MAX_SHEET_BYTES) {
			fail("BAD_REQUEST", "GOOGLE_SHEET_TOO_LARGE");
		}
		if (
			text.trimStart().startsWith("<!DOCTYPE html") ||
			text.includes("<html")
		) {
			fail("BAD_REQUEST", "GOOGLE_SHEET_NOT_PUBLIC_OR_ACCESSIBLE");
		}
		return text;
	}
	fail("BAD_REQUEST", "GOOGLE_SHEET_TOO_MANY_REDIRECTS");
}

export async function listSheetSources(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canManageRoutineEvaluation(live)) fail("FORBIDDEN", "HCO_REQUIRED");

			return tx
				.select()
				.from(evaluationSheetSources)
				.where(
					eq(evaluationSheetSources.evaluationPeriodId, evaluationPeriodId),
				)
				.orderBy(desc(evaluationSheetSources.updatedAt));
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function upsertSheetSource(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof upsertSheetSourceSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const data = upsertSheetSourceSchema.parse(input);
	const parsedUrl = parseGoogleSheetUrl(data.spreadsheetUrl);

	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!live || !canManageRoutineEvaluation(live))
			fail("FORBIDDEN", "HCO_REQUIRED");

		const [period] = await tx
			.select({ id: evaluationPeriods.id, status: evaluationPeriods.status })
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("share");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");

		const [saved] = data.id
			? await tx
					.update(evaluationSheetSources)
					.set({
						sourceType: data.sourceType,
						cycleNumber: data.cycleNumber,
						label: data.label,
						spreadsheetUrl: parsedUrl.normalizedUrl,
						spreadsheetId: parsedUrl.spreadsheetId,
						sheetGid: parsedUrl.sheetGid,
						columnMapping: data.columnMapping,
						isActive: data.isActive,
						configuredByUserId: live.userId,
					})
					.where(
						and(
							eq(evaluationSheetSources.id, data.id),
							eq(
								evaluationSheetSources.evaluationPeriodId,
								data.evaluationPeriodId,
							),
						),
					)
					.returning()
			: await tx
					.insert(evaluationSheetSources)
					.values({
						evaluationPeriodId: data.evaluationPeriodId,
						sourceType: data.sourceType,
						cycleNumber: data.cycleNumber,
						label: data.label,
						spreadsheetUrl: parsedUrl.normalizedUrl,
						spreadsheetId: parsedUrl.spreadsheetId,
						sheetGid: parsedUrl.sheetGid,
						columnMapping: data.columnMapping,
						isActive: data.isActive,
						configuredByUserId: live.userId,
					})
					.returning();

		if (!saved) fail("NOT_FOUND", "SHEET_SOURCE_NOT_FOUND");

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: data.evaluationPeriodId,
			entityType: "SHEET_SOURCE",
			entityId: saved.id,
			actorUserId: live.userId,
			action: data.id ? "SHEET_SOURCE_UPDATED" : "SHEET_SOURCE_CREATED",
			reason: `Konfigurasi tautan Google Spreadsheet (${data.label})`,
			beforeState: null,
			afterState: {
				sourceType: saved.sourceType,
				cycleNumber: saved.cycleNumber,
				spreadsheetId: saved.spreadsheetId,
				sheetGid: saved.sheetGid,
			},
		});

		return saved;
	});
}

export async function deleteSheetSource(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof deleteSheetSourceSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const { sheetSourceId } = deleteSheetSourceSchema.parse(input);

	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageManualEvaluation(tx, live, true)) ||
			canManageRoutineEvaluation(live);
		if (!live || !allowed) fail("FORBIDDEN", "HCO_REQUIRED");

		const [deleted] = await tx
			.delete(evaluationSheetSources)
			.where(eq(evaluationSheetSources.id, sheetSourceId))
			.returning();
		if (!deleted) fail("NOT_FOUND", "SHEET_SOURCE_NOT_FOUND");

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: deleted.evaluationPeriodId,
			entityType: "SHEET_SOURCE",
			entityId: deleted.id,
			actorUserId: live.userId,
			action: "SHEET_SOURCE_DELETED",
			reason: `Hapus konfigurasi Google Spreadsheet (${deleted.label})`,
			beforeState: {
				label: deleted.label,
				spreadsheetId: deleted.spreadsheetId,
			},
			afterState: null,
		});

		return { success: true };
	});
}

export async function previewSheetSource(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof previewSheetSourceSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const data = previewSheetSourceSchema.parse(input);

	const context = await db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canManageRoutineEvaluation(live)) fail("FORBIDDEN", "HCO_REQUIRED");

			const [source] = await tx
				.select()
				.from(evaluationSheetSources)
				.where(eq(evaluationSheetSources.id, data.sheetSourceId));
			if (!source) fail("NOT_FOUND", "SHEET_SOURCE_NOT_FOUND");

			const [period] = await tx
				.select({
					id: evaluationPeriods.id,
					srPeriodId: evaluationPeriods.srPeriodId,
					status: evaluationPeriods.status,
				})
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, source.evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			const [roster, existing] = await Promise.all([
				readSrPeriodEvaluationRoster(tx, period.srPeriodId),
				tx
					.select({
						respondentKey: evaluationGformResponses.respondentKey,
						targetUserId: evaluationGformResponses.targetUserId,
					})
					.from(evaluationGformResponses)
					.where(
						and(
							eq(
								evaluationGformResponses.evaluationPeriodId,
								source.evaluationPeriodId,
							),
							eq(evaluationGformResponses.sourceType, source.sourceType),
							eq(evaluationGformResponses.cycleNumber, source.cycleNumber),
						),
					),
			]);
			return {
				live,
				source,
				period,
				roster,
				existingKeys: new Set(
					existing.map(
						(row) =>
							`${row.respondentKey.trim().toLowerCase()}::${row.targetUserId}`,
					),
				),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);

	const { exportCsvUrl } = parseGoogleSheetUrl(context.source.spreadsheetUrl);
	const csvText = await fetchGoogleSheetCsv(exportCsvUrl);
	const table = parseCsvTable(csvText);
	const mappedRows = mapSheetTableToGformRows({
		headers: table.headers,
		rows: table.rows,
		mapping: context.source.columnMapping,
		sourceType: context.source.sourceType,
	});
	const summary = evaluateGformBatch({
		sourceType: context.source.sourceType,
		rows: mappedRows,
		roster: context.roster,
		existingKeys: context.existingKeys,
	});
	const canSeeSensitive = canViewCommentsAndEvaluatorIdentity(context.live);

	return {
		sourceId: context.source.id,
		label: context.source.label,
		headers: table.headers,
		totalRows: summary.totalRows,
		validCount: summary.validCount,
		invalidCount: summary.invalidCount,
		duplicateCount: summary.duplicateCount,
		canSync: context.period.status !== "FINAL" && summary.validCount > 0,
		rows: summary.rows.slice(0, data.maxPreviewRows).map((row) => ({
			...row,
			normalizedRespondentKey: canSeeSensitive
				? row.normalizedRespondentKey
				: "[TERLINDUNGI]",
			comment: canSeeSensitive ? row.comment : null,
		})),
	};
}

export async function syncSheetSource(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof syncSheetSourceSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const data = syncSheetSourceSchema.parse(input);

	// 1. Read sheet configuration outside write lock so external HTTP never holds DB locks.
	const sourceRow = await db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canManageRoutineEvaluation(live)) fail("FORBIDDEN", "HCO_REQUIRED");
			const [source] = await tx
				.select()
				.from(evaluationSheetSources)
				.where(eq(evaluationSheetSources.id, data.sheetSourceId));
			if (!source) fail("NOT_FOUND", "SHEET_SOURCE_NOT_FOUND");
			return source;
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);

	const { exportCsvUrl } = parseGoogleSheetUrl(sourceRow.spreadsheetUrl);
	let csvText: string;
	try {
		csvText = await fetchGoogleSheetCsv(exportCsvUrl);
	} catch (error) {
		await db
			.update(evaluationSheetSources)
			.set({
				lastSyncedAt: new Date(),
				lastSyncStatus: "FAILED",
				lastSyncSummary: {
					error:
						error instanceof Error
							? error.message
							: "GOOGLE_SHEET_FETCH_FAILED",
				},
			})
			.where(eq(evaluationSheetSources.id, sourceRow.id));
		throw error;
	}

	const table = parseCsvTable(csvText);
	const mappedRows = mapSheetTableToGformRows({
		headers: table.headers,
		rows: table.rows,
		mapping: sourceRow.columnMapping,
		sourceType: sourceRow.sourceType,
	});

	const result = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (!live || !canManageRoutineEvaluation(live))
			fail("FORBIDDEN", "HCO_REQUIRED");

		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				srPeriodId: evaluationPeriods.srPeriodId,
				status: evaluationPeriods.status,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, sourceRow.evaluationPeriodId))
			.for("update");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");

		const [roster, existing] = await Promise.all([
			readSrPeriodEvaluationRoster(tx, period.srPeriodId),
			tx
				.select({
					respondentKey: evaluationGformResponses.respondentKey,
					targetUserId: evaluationGformResponses.targetUserId,
				})
				.from(evaluationGformResponses)
				.where(
					and(
						eq(
							evaluationGformResponses.evaluationPeriodId,
							sourceRow.evaluationPeriodId,
						),
						eq(evaluationGformResponses.sourceType, sourceRow.sourceType),
						eq(evaluationGformResponses.cycleNumber, sourceRow.cycleNumber),
					),
				),
		]);

		const existingKeys = new Set(
			existing.map(
				(row) =>
					`${row.respondentKey.trim().toLowerCase()}::${row.targetUserId}`,
			),
		);
		const summary = evaluateGformBatch({
			sourceType: sourceRow.sourceType,
			rows: mappedRows,
			roster,
			existingKeys,
		});

		const validRows = summary.rows.filter(
			(
				row,
			): row is (typeof summary.rows)[number] & {
				targetUserId: string;
				totalScore: number;
			} =>
				row.status === "VALID" &&
				row.targetUserId !== null &&
				row.totalScore !== null,
		);

		if (validRows.length > 0) {
			await tx.insert(evaluationGformResponses).values(
				validRows.map((row) => ({
					evaluationPeriodId: sourceRow.evaluationPeriodId,
					sourceType: sourceRow.sourceType,
					cycleNumber: sourceRow.cycleNumber,
					sourceReference: `sheet:${sourceRow.id} (${sourceRow.label})`,
					respondentKey: row.normalizedRespondentKey,
					respondentRole: row.respondentRole,
					targetUserId: row.targetUserId,
					buildingCode: row.buildingCode,
					answers: row.answers,
					totalScore: row.totalScore,
					comment: row.comment,
					importedByUserId: live.userId,
				})),
			);
		}

		const syncSummary = {
			totalRows: summary.totalRows,
			insertedCount: validRows.length,
			duplicateCount: summary.duplicateCount,
			invalidCount: summary.invalidCount,
		};

		await tx
			.update(evaluationSheetSources)
			.set({
				lastSyncedAt: new Date(),
				lastSyncStatus: "SUCCESS",
				lastSyncSummary: syncSummary,
			})
			.where(eq(evaluationSheetSources.id, sourceRow.id));

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: sourceRow.evaluationPeriodId,
			entityType: "SHEET_SOURCE",
			entityId: sourceRow.id,
			actorUserId: live.userId,
			action: "SHEET_SOURCE_SYNCED",
			reason: `Sinkronisasi read-only Google Spreadsheet (${sourceRow.label})`,
			beforeState: null,
			afterState: syncSummary,
		});

		return {
			sourceId: sourceRow.id,
			label: sourceRow.label,
			...syncSummary,
		};
	});
	invalidatePeriodRecapCache(sourceRow.evaluationPeriodId);
	return result;
}
