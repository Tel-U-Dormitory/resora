/**
 * Logika murni formulir kegiatan (fase 5B): nilai awal, konversi WIB,
 * validasi sisi klien, pratinjau roster, draf lokal, dan pemetaan galat server
 * ke field yang tepat. Aturan roster meniru `resolveRoster` di server; server
 * tetap otoritatif saat terbit.
 */

export const DORM_HALL = { lat: -6.9712891, lng: 107.628339 } as const;
export const DEFAULT_RADIUS_M = 20;
export const DEFAULT_GRACE_MIN = 15;
export const DEFAULT_QR_TTL_MIN = 360;
const WIB_OFFSET = "+07:00";

export type EventScope = "internal" | "dt";
export type AudienceKind = "SR" | "COMMITTEE";
export type PlaceKind = "DORM_HALL" | "CUSTOM";

export const STEP_IDS = [
	"info",
	"jadwal",
	"lokasi",
	"peserta",
	"tinjau",
] as const;
export type StepId = (typeof STEP_IDS)[number];

export const STEP_LABELS: Record<StepId, string> = {
	info: "Info",
	jadwal: "Jadwal",
	lokasi: "Lokasi",
	peserta: "Peserta",
	tinjau: "Tinjau",
};

/** Pedoman §10.3.6; "" = belum dipilih, NONE = rapat/briefing (tidak dinilai). */
export type EventCategoryChoice = "" | "ANNUAL" | "MONTHLY" | "WEEKLY" | "NONE";
export const EVENT_CATEGORY_LABELS: Record<
	Exclude<EventCategoryChoice, "">,
	string
> = {
	ANNUAL: "Tahunan",
	MONTHLY: "Bulanan",
	WEEKLY: "Mingguan",
	NONE: "Rapat atau briefing (tidak dinilai)",
};

export interface EventFormState {
	title: string;
	category: EventCategoryChoice;
	description: string;
	startDate: string;
	startTime: string;
	endDate: string;
	endTime: string;
	place: PlaceKind;
	lat: string;
	lng: string;
	radius: string;
	grace: string;
	qrTtl: string;
	audience: AudienceKind;
	committeeId: string | null;
	allSr: boolean;
	allDt: boolean;
	inti: boolean;
	kadep: boolean;
	departments: string[];
	individuals: string[];
	exclude: string[];
}

export type FieldKey =
	| "title"
	| "category"
	| "description"
	| "startsAt"
	| "endsAt"
	| "lat"
	| "lng"
	| "radius"
	| "grace"
	| "qrTtl"
	| "participants"
	| "committee";

export type FormErrors = Partial<Record<FieldKey, string>>;

export const STEP_OF_FIELD: Record<FieldKey, StepId> = {
	title: "info",
	category: "info",
	description: "info",
	startsAt: "jadwal",
	endsAt: "jadwal",
	lat: "lokasi",
	lng: "lokasi",
	radius: "lokasi",
	grace: "lokasi",
	qrTtl: "lokasi",
	participants: "peserta",
	committee: "peserta",
};

/** Tanggal & jam dinding di Asia/Jakarta untuk instan tertentu. */
export function toWibParts(instant: Date | string) {
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Jakarta",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
	}).formatToParts(new Date(instant));
	const pick = (type: string) =>
		parts.find((part) => part.type === type)?.value ?? "";
	return {
		date: `${pick("year")}-${pick("month")}-${pick("day")}`,
		time: `${pick("hour")}:${pick("minute")}`,
	};
}

export function wibToIso(date: string, time: string) {
	return `${date}T${time}:00${WIB_OFFSET}`;
}

function wibInstant(date: string, time: string) {
	if (!date || !time) return null;
	const value = new Date(wibToIso(date, time));
	return Number.isNaN(value.getTime()) ? null : value;
}

export function createInitialForm(scope: EventScope): EventFormState {
	const start = toWibParts(new Date(Date.now() + 60 * 60_000));
	const end = toWibParts(new Date(Date.now() + 3 * 60 * 60_000));
	return {
		title: "",
		category: scope === "dt" ? "NONE" : "",
		description: "",
		startDate: start.date,
		startTime: start.time,
		endDate: end.date,
		endTime: end.time,
		place: "DORM_HALL",
		lat: String(DORM_HALL.lat),
		lng: String(DORM_HALL.lng),
		radius: String(DEFAULT_RADIUS_M),
		grace: String(DEFAULT_GRACE_MIN),
		qrTtl: String(DEFAULT_QR_TTL_MIN),
		audience: "SR",
		committeeId: null,
		allSr: false,
		allDt: scope === "dt",
		inti: false,
		kadep: false,
		departments: [],
		individuals: [],
		exclude: [],
	};
}

/** Bentuk detail server (`attendance.detail`) → state formulir. */
export function formFromDetail(
	detail: {
		event: {
			title: string;
			description: string | null;
			startsAt: string | Date;
			endsAt: string | Date;
			organizationContext?: string | null;
			committeeId?: string | null;
			evaluationCategory?: Exclude<EventCategoryChoice, ""> | null;
			rosterCriteria: {
				allSr: boolean;
				allDt?: boolean;
				inti: boolean;
				kadep: boolean;
				departments: string[];
				individuals: string[];
				include: string[];
				exclude: string[];
			} | null;
		};
		session: {
			centerLat: number | string;
			centerLng: number | string;
			geofenceRadiusM: number;
			lateGraceMinutes: number;
			qrTtlMinutes: number;
		} | null;
	},
	scope: EventScope = "internal",
): EventFormState {
	const start = toWibParts(detail.event.startsAt);
	const end = toWibParts(detail.event.endsAt);
	const criteria = detail.event.rosterCriteria;
	const lat = Number(detail.session?.centerLat ?? DORM_HALL.lat);
	const lng = Number(detail.session?.centerLng ?? DORM_HALL.lng);
	const atDormHall =
		Math.abs(lat - DORM_HALL.lat) < 1e-7 &&
		Math.abs(lng - DORM_HALL.lng) < 1e-7;
	return {
		title: detail.event.title,
		category: detail.event.evaluationCategory ?? (scope === "dt" ? "NONE" : ""),
		description: detail.event.description ?? "",
		startDate: start.date,
		startTime: start.time,
		endDate: end.date,
		endTime: end.time,
		place: atDormHall ? "DORM_HALL" : "CUSTOM",
		lat: String(lat),
		lng: String(lng),
		radius: String(detail.session?.geofenceRadiusM ?? DEFAULT_RADIUS_M),
		grace: String(detail.session?.lateGraceMinutes ?? DEFAULT_GRACE_MIN),
		qrTtl: String(detail.session?.qrTtlMinutes ?? DEFAULT_QR_TTL_MIN),
		audience:
			detail.event.organizationContext === "COMMITTEE" ? "COMMITTEE" : "SR",
		committeeId: detail.event.committeeId ?? null,
		allSr: criteria?.allSr ?? false,
		allDt: criteria?.allDt ?? false,
		inti: criteria?.inti ?? false,
		kadep: criteria?.kadep ?? false,
		departments: criteria?.departments ?? [],
		individuals: [
			...new Set([
				...(criteria?.individuals ?? []),
				...(criteria?.include ?? []),
			]),
		],
		exclude: criteria?.exclude ?? [],
	};
}

function parseInteger(raw: string) {
	const value = Number(raw);
	return raw.trim() !== "" && Number.isInteger(value) ? value : null;
}

export type DepartmentCode =
	| "INTI"
	| "HCO"
	| "ADAPTIF"
	| "SOSIAL"
	| "RND"
	| "MEDIA"
	| "AKADEMIK"
	| "SPIRITUAL";

export interface DraftPayload {
	title: string;
	description: string;
	startsAt: string;
	endsAt: string;
	organizationContext: AudienceKind;
	evaluationCategory: Exclude<EventCategoryChoice, ""> | null;
	committeeId: string | null;
	rosterCriteria: {
		allSr: boolean;
		departments: DepartmentCode[];
		inti: boolean;
		kadep: boolean;
		individuals: string[];
		include: string[];
		exclude: string[];
		allDt: boolean;
	};
	session: {
		centerLat: number;
		centerLng: number;
		geofenceRadiusM: number;
		lateGraceMinutes: number;
		qrTtlMinutes: number;
	};
}

/** Validasi sisi klien per field; server tetap memvalidasi ulang. */
export function validateForm(form: EventFormState): FormErrors {
	const errors: FormErrors = {};
	if (!form.title.trim()) errors.title = "Judul kegiatan wajib diisi.";
	else if (form.title.trim().length > 200)
		errors.title = "Judul maksimal 200 karakter.";
	if (!form.category) errors.category = "Pilih kategori kegiatan.";
	if (form.description.length > 5000)
		errors.description = "Deskripsi maksimal 5.000 karakter.";

	const start = wibInstant(form.startDate, form.startTime);
	const end = wibInstant(form.endDate, form.endTime);
	if (!start) errors.startsAt = "Isi tanggal dan jam mulai.";
	if (!end) errors.endsAt = "Isi tanggal dan jam selesai.";
	if (start && end && end <= start)
		errors.endsAt = "Waktu selesai harus setelah waktu mulai.";

	if (form.place === "CUSTOM") {
		const lat = Number(form.lat);
		const lng = Number(form.lng);
		if (form.lat.trim() === "" || !Number.isFinite(lat) || Math.abs(lat) > 90)
			errors.lat = "Lintang harus angka antara -90 dan 90.";
		if (form.lng.trim() === "" || !Number.isFinite(lng) || Math.abs(lng) > 180)
			errors.lng = "Bujur harus angka antara -180 dan 180.";
	}
	const radius = parseInteger(form.radius);
	if (radius === null || radius <= 0)
		errors.radius = "Radius harus bilangan bulat lebih dari 0 meter.";
	const grace = parseInteger(form.grace);
	if (grace === null || grace < 0)
		errors.grace = "Toleransi harus bilangan bulat 0 menit atau lebih.";
	const ttl = parseInteger(form.qrTtl);
	if (ttl === null || ttl <= 0)
		errors.qrTtl = "Masa berlaku QR harus bilangan bulat lebih dari 0 menit.";

	if (form.audience === "COMMITTEE" && !form.committeeId)
		errors.committee = "Pilih kepanitiaan terlebih dahulu.";
	return errors;
}

/** Hanya dipanggil setelah `validateForm` kosong. */
export function buildPayload(form: EventFormState): DraftPayload {
	const committee = form.audience === "COMMITTEE";
	const place =
		form.place === "DORM_HALL"
			? DORM_HALL
			: { lat: Number(form.lat), lng: Number(form.lng) };
	return {
		title: form.title.trim(),
		description: form.description.trim(),
		startsAt: wibToIso(form.startDate, form.startTime),
		endsAt: wibToIso(form.endDate, form.endTime),
		organizationContext: form.audience,
		evaluationCategory: form.category || null,
		committeeId: committee ? form.committeeId : null,
		rosterCriteria: {
			allSr: committee ? false : form.allSr,
			departments: committee ? [] : (form.departments as DepartmentCode[]),
			inti: committee ? false : form.inti,
			kadep: committee ? false : form.kadep,
			individuals: form.individuals,
			include: [],
			exclude: form.exclude,
			allDt: committee ? false : form.allDt,
		},
		session: {
			centerLat: place.lat,
			centerLng: place.lng,
			geofenceRadiusM: Number(form.radius),
			lateGraceMinutes: Number(form.grace),
			qrTtlMinutes: Number(form.qrTtl),
		},
	};
}

export interface Person {
	userId: string;
	nim: string;
	name: string;
	departmentCode: string;
	positionCode: string;
	buildingName?: string | null;
}

/** Pencocokan kriteria sama dengan `resolveRoster`/`resolveCommitteeRoster` server. */
export function resolveRosterPreview(
	people: readonly Person[],
	form: EventFormState,
	committeeMemberIds: ReadonlySet<string> | null,
): Person[] {
	const excluded = new Set(form.exclude);
	const added = new Set(form.individuals);
	const departments = new Set(form.departments);
	const matched = people.filter((person) => {
		if (excluded.has(person.userId)) return false;
		if (added.has(person.userId)) return true;
		if (form.audience === "COMMITTEE")
			return committeeMemberIds?.has(person.userId) ?? false;
		if (person.positionCode === "DT") return form.allDt;
		return (
			form.allSr ||
			departments.has(person.departmentCode) ||
			(form.inti && person.departmentCode === "INTI") ||
			(form.kadep &&
				person.departmentCode !== "INTI" &&
				person.positionCode === "KADEP")
		);
	});
	return [...new Map(matched.map((p) => [p.userId, p])).values()].sort((a, b) =>
		a.nim.localeCompare(b.nim),
	);
}

export function hasAudienceCriteria(form: EventFormState) {
	if (form.audience === "COMMITTEE") return Boolean(form.committeeId);
	return (
		form.allSr ||
		form.allDt ||
		form.inti ||
		form.kadep ||
		form.departments.length > 0 ||
		form.individuals.length > 0
	);
}

/** Galat server (JSON isu zod, atau kode pesan) → field + pesan umum. */
export function mapServerError(error: unknown): {
	fields: FormErrors;
	general: string | null;
} {
	const message =
		error && typeof error === "object" && "message" in error
			? String((error as { message: unknown }).message)
			: "";
	const fields: FormErrors = {};
	const place = (key: FieldKey, text: string) => {
		fields[key] ??= text;
	};
	let issues: { path?: (string | number)[]; message?: string }[] | null = null;
	try {
		const parsed: unknown = JSON.parse(message);
		if (Array.isArray(parsed)) issues = parsed;
	} catch {
		issues = null;
	}
	const codeText = issues
		? issues.map((issue) => issue.message ?? "").join(" ")
		: message;

	if (issues) {
		for (const issue of issues) {
			const [head, tail] = issue.path ?? [];
			const text = issue.message ?? "";
			if (head === "title")
				place("title", "Judul tidak valid. Isi 1–200 karakter.");
			else if (head === "evaluationCategory")
				place("category", "Pilih kategori kegiatan.");
			else if (head === "description")
				place("description", "Deskripsi terlalu panjang.");
			else if (head === "startsAt")
				place("startsAt", "Waktu mulai tidak valid.");
			else if (head === "endsAt") place("endsAt", "Waktu selesai tidak valid.");
			else if (head === "session") {
				if (tail === "centerLat")
					place("lat", "Lintang harus antara -90 dan 90.");
				else if (tail === "centerLng")
					place("lng", "Bujur harus antara -180 dan 180.");
				else if (tail === "geofenceRadiusM")
					place("radius", "Radius harus bilangan bulat lebih dari 0.");
				else if (tail === "lateGraceMinutes")
					place("grace", "Toleransi harus bilangan bulat 0 atau lebih.");
				else if (tail === "qrTtlMinutes")
					place("qrTtl", "Masa berlaku QR harus lebih dari 0 menit.");
			} else if (head === "rosterCriteria" || head === "committeeId")
				place("participants", "Kriteria peserta tidak valid.");
			else if (text === "Event end must follow start")
				place("endsAt", "Waktu selesai harus setelah waktu mulai.");
		}
	}
	if (codeText.includes("Event end must follow start"))
		place("endsAt", "Waktu selesai harus setelah waktu mulai.");
	if (codeText.includes("EVENT_ORGANIZATION_CRITERIA_INVALID"))
		place(
			"participants",
			"Peserta tidak sesuai konteks organisasi. Kegiatan kepanitiaan harus memilih panitia tanpa kriteria SR; kegiatan SR tidak boleh memilih panitia.",
		);
	if (codeText.includes("DT_EVENT_SCOPE_REQUIRED"))
		place("participants", "Kegiatan ADAPTIF hanya boleh mengundang Dorm Team.");
	if (codeText.includes("EVENT_ORGANIZATION_CHANGED"))
		place(
			"participants",
			"Konteks organisasi kegiatan tidak bisa diubah. Buat kegiatan baru.",
		);
	if (codeText.includes("COMMITTEE_BONUS_SELF_EDIT_DENIED"))
		place(
			"category",
			"Kategori ini menentukan bonus jabatanmu sendiri. Minta HCO lain mengubahnya.",
		);
	if (codeText.includes("COMMITTEE_NOT_FOUND"))
		place("committee", "Kepanitiaan tidak ditemukan.");
	if (codeText.includes("COMMITTEE_ACCESS_DENIED"))
		place("committee", "Kamu tidak berhak memakai kepanitiaan ini.");

	if (Object.keys(fields).length > 0) return { fields, general: null };
	if (/FORBIDDEN|HCO access required/.test(message))
		return { fields, general: "Kamu tidak berhak menyimpan kegiatan ini." };
	if (/Event\/session state/.test(message))
		return {
			fields,
			general: "Kegiatan ini sudah terbit atau berubah. Muat ulang halaman.",
		};
	return {
		fields,
		general: "Gagal menyimpan. Periksa isian lalu coba lagi.",
	};
}

/** Langkah pertama yang memuat galat; null bila tidak ada. */
export function firstStepWithError(errors: FormErrors): StepId | null {
	const keys = Object.keys(errors) as FieldKey[];
	for (const step of STEP_IDS) {
		if (keys.some((key) => STEP_OF_FIELD[key] === step)) return step;
	}
	return null;
}

export function stepHasError(errors: FormErrors, step: StepId) {
	return (Object.keys(errors) as FieldKey[]).some(
		(key) => STEP_OF_FIELD[key] === step,
	);
}

/* ------------------------------ Draf lokal ------------------------------ */

export interface LocalDraft {
	form: EventFormState;
	step: StepId;
	savedAt: string;
}

export function localDraftKey(
	userId: string,
	scope: EventScope,
	eventId: string | null,
) {
	return `resora-event-draft:${userId}:${scope}:${eventId ?? "baru"}`;
}

export function readLocalDraft(key: string): LocalDraft | null {
	try {
		const raw = window.localStorage.getItem(key);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as LocalDraft;
		if (!parsed?.form || typeof parsed.form.title !== "string") return null;
		// Draf lama belum punya kategori.
		parsed.form.category ??= "";
		return parsed;
	} catch {
		return null;
	}
}

export function writeLocalDraft(key: string, draft: LocalDraft) {
	try {
		window.localStorage.setItem(key, JSON.stringify(draft));
	} catch {
		/* penyimpanan penuh atau diblokir: draf lokal opsional */
	}
}

export function clearLocalDraft(key: string) {
	try {
		window.localStorage.removeItem(key);
	} catch {
		/* abaikan */
	}
}

/** Draf kosong (belum diisi pengguna) tidak perlu disimpan. */
export function isFormPristine(form: EventFormState, scope: EventScope) {
	const base = createInitialForm(scope);
	return (
		form.title.trim() === "" &&
		form.description.trim() === "" &&
		form.individuals.length === 0 &&
		form.exclude.length === 0 &&
		form.departments.length === 0 &&
		form.committeeId === null &&
		form.allSr === base.allSr &&
		form.inti === base.inti &&
		form.kadep === base.kadep &&
		form.place === base.place
	);
}
