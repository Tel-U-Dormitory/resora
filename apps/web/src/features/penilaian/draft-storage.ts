export interface ScoreDraft {
	commitment: number | null;
	teamwork: number | null;
	communication: number | null;
	contribution: number | null;
	comment: string;
	updatedAt: string;
}

/** Skor dimulai kosong (null) supaya setiap nilai diisi sadar oleh penilai. */
export function defaultScoreDraft(): ScoreDraft {
	return {
		commitment: null,
		teamwork: null,
		communication: null,
		contribution: null,
		comment: "",
		updatedAt: "",
	};
}

export function buildDraftKey(params: {
	kind: "event" | "department";
	periodId: string;
	scopeId: string;
	targetUserId: string;
}): string {
	return `resora:penilaian:draft2:${params.kind}:${params.periodId}:${params.scopeId}:${params.targetUserId}`;
}

function clampScore(value: unknown): number | null {
	if (typeof value !== "number" || !Number.isFinite(value)) {
		return null;
	}
	return Math.max(0, Math.min(100, Math.round(value)));
}

export function loadScoreDraft(key: string): ScoreDraft | null {
	if (typeof window === "undefined") return null;
	try {
		const raw = window.localStorage.getItem(key);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as Partial<ScoreDraft>;
		return {
			commitment: clampScore(parsed.commitment),
			teamwork: clampScore(parsed.teamwork),
			communication: clampScore(parsed.communication),
			contribution: clampScore(parsed.contribution),
			comment: typeof parsed.comment === "string" ? parsed.comment : "",
			updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
		};
	} catch {
		return null;
	}
}

export function saveScoreDraft(key: string, draft: ScoreDraft): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(
			key,
			JSON.stringify({
				...draft,
				updatedAt: new Date().toISOString(),
			}),
		);
	} catch {
		// Abaikan bila kuota penyimpanan peramban penuh atau dibatasi.
	}
}

export function clearScoreDraft(key: string): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.removeItem(key);
	} catch {
		// Abaikan bila penyimpanan lokal tidak tersedia.
	}
}
