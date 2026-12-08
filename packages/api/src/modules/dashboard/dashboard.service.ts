import type {
	DashboardPeriod,
	DitmawaPagedInput,
	DitmawaPeriodInput,
	SectionResult,
} from "./dashboard.contracts";
import type { DitmawaSources } from "./dashboard.sources";

type PerformanceData = Extract<
	Awaited<ReturnType<DitmawaSources["performance"]>>,
	{ state: "ready" }
>;

const GENERIC_ERROR = "Data tidak dapat dimuat saat ini. Coba lagi nanti.";
const NO_PERIOD = "Periode menjabat belum tersedia.";

function ready<T>(data: T): SectionResult<T> {
	return { state: "ready", data };
}
function unavailable<T>(message: string): SectionResult<T> {
	return { state: "unavailable", message };
}
// A failing source degrades only its own section; details stay in server logs.
async function guard<T>(
	run: () => Promise<SectionResult<T>>,
): Promise<SectionResult<T>> {
	try {
		return await run();
	} catch (error) {
		console.error("ditmawa dashboard section failed", error);
		return { state: "error", message: GENERIC_ERROR };
	}
}

const jakarta = (date: string) => new Date(`${date}T00:00:00+07:00`);
function nextDay(date: string) {
	const d = jakarta(date);
	d.setUTCDate(d.getUTCDate() + 1);
	return d;
}

export type PeriodResolution = {
	period: DashboardPeriod | null;
	available: DashboardPeriod[];
};

// Explicit period wins; otherwise the SR period containing today, else the latest.
export async function resolvePeriod(
	sources: DitmawaSources,
	periodId?: string,
): Promise<PeriodResolution & { invalid: boolean }> {
	const rows = await sources.periods();
	const available = rows.map((row) => ({
		id: row.periodId,
		name: row.name,
		startsOn: row.startsOn,
		endsOn: row.endsOn,
	}));
	if (periodId) {
		const chosen = available.find((p) => p.id === periodId) ?? null;
		return { period: chosen, available, invalid: chosen === null };
	}
	const today = sources.today();
	const current =
		available.find((p) => p.startsOn <= today && today <= p.endsOn) ??
		available.at(-1) ??
		null;
	return { period: current, available, invalid: false };
}

export function createDitmawaDashboard(sources: DitmawaSources) {
	async function withPeriod<T>(
		input: DitmawaPeriodInput,
		run: (period: DashboardPeriod) => Promise<SectionResult<T>>,
	) {
		return guard(async () => {
			const { period, invalid } = await resolvePeriod(sources, input.periodId);
			if (invalid)
				return unavailable<T>("Periode yang dipilih tidak ditemukan.");
			if (!period) return unavailable<T>(NO_PERIOD);
			return run(period);
		});
	}

	const api = {
		periods: () =>
			guard(async () => {
				const { period, available } = await resolvePeriod(sources);
				return ready({ current: period, available });
			}),

		organization: () =>
			guard(async () => {
				const summary = await sources.organization();
				return ready({
					...summary,
					note: "Ringkasan agregat; nama dan identitas anggota tidak ditampilkan.",
				});
			}),

		activities: (input: DitmawaPagedInput) =>
			withPeriod(input, async (period) => {
				const result = await sources.events({
					from: jakarta(period.startsOn),
					to: nextDay(period.endsOn),
					limit: input.pageSize,
					offset: (input.page - 1) * input.pageSize,
				});
				if (result.total === 0)
					return {
						state: "empty",
						message: "Belum ada kegiatan pada periode ini.",
					};
				return ready({
					period,
					published: result.published,
					closed: result.closed,
					total: result.total,
					page: input.page,
					pageSize: input.pageSize,
					items: result.items,
				});
			}),

		attendance: (input: DitmawaPeriodInput) =>
			withPeriod(input, async (period) => {
				const data = await sources.attendance(period.id);
				if (data.participantCount === 0 || data.scoredEventCount === 0)
					return {
						state: "empty",
						message:
							"Belum ada kegiatan berpoin atau peserta pada periode ini.",
					};
				const counted = data.attendedCount + data.absentCount;
				return ready({
					...data,
					// Count ratio, not attendance points (matches the SR dashboard rule).
					attendancePercentage:
						counted > 0
							? Math.round((data.attendedCount / counted) * 1000) / 10
							: null,
				});
			}),

		points: (input: DitmawaPeriodInput) =>
			withPeriod(input, async (period) => {
				const data = await sources.attendance(period.id);
				if (data.scoredEventCount === 0)
					return {
						state: "empty",
						message: "Belum ada poin kehadiran pada periode ini.",
					};
				return ready({
					period: data.period,
					totalPoints: data.totalPoints,
					maximumPossiblePoints: data.maximumPossiblePoints,
					byDepartment: data.byDepartment.map((row) => ({
						code: row.code,
						name: row.name,
						points: row.points,
					})),
				});
			}),

		performance: () =>
			guard<PerformanceData>(async () => {
				const data = await sources.performance();
				if (data.state === "missing_period")
					return unavailable<PerformanceData>(
						"Periode evaluasi aktif belum ditetapkan.",
					);
				if (data.state === "not_final")
					return unavailable<PerformanceData>(
						`Hasil penilaian periode ${data.periodName} belum difinalisasi.`,
					);
				return ready(data);
			}),

		violations: (input: DitmawaPeriodInput) =>
			withPeriod(input, async (period) => {
				const data = await sources.violations({
					dateFrom: period.startsOn,
					dateTo: period.endsOn,
				});
				if (data.totalActive === 0)
					return {
						state: "empty",
						message: "Belum ada pelanggaran tercatat pada periode ini.",
					};
				return ready({ ...data, period });
			}),

		cleanliness: () =>
			guard(async () => {
				const data = await sources.cleanliness();
				if (data.periods.length === 0)
					return {
						state: "empty",
						message: "Belum ada periode inspeksi kebersihan kamar.",
					};
				return ready(data);
			}),

		dailyMinutes: (input: DitmawaPagedInput) =>
			withPeriod(input, async (period) => {
				const data = await sources.dailyMinutes({
					dateFrom: period.startsOn,
					dateTo: period.endsOn,
					limit: input.pageSize,
					offset: (input.page - 1) * input.pageSize,
				});
				if (data.total === 0)
					return {
						state: "empty",
						message: "Belum ada berita acara yang dipublikasikan.",
					};
				return ready({
					period,
					total: data.total,
					page: input.page,
					pageSize: input.pageSize,
					items: data.items,
				});
			}),

		// Sources that do not exist yet: never simulated (PRD §9.2).
		socialIssues: async (): Promise<SectionResult<never>> => ({
			state: "coming_soon",
			message:
				"Modul pelaporan isu sosial belum tersedia. Alur dan backend dirancang terpisah.",
		}),
		timeline: async (): Promise<SectionResult<never>> => ({
			state: "coming_soon",
			message:
				"Timeline Google Calendar menunggu integrasi sinkronisasi kalender resmi SR.",
		}),
		externalEvaluation: async (): Promise<SectionResult<never>> => ({
			state: "coming_soon",
			message:
				"Evaluasi eksternal berbasis penugasan menunggu model assignment (DIT-02/DIT-04).",
		}),
	};

	async function overview(input: DitmawaPeriodInput) {
		const resolved = await guard(async () =>
			ready(await resolvePeriod(sources, input.periodId)),
		);
		const paged = { ...input, page: 1, pageSize: 5 };
		const [
			organization,
			activities,
			attendance,
			points,
			performance,
			violations,
			cleanliness,
			dailyMinutes,
			socialIssues,
			timeline,
			externalEvaluation,
		] = await Promise.all([
			api.organization(),
			api.activities(paged),
			api.attendance(input),
			api.points(input),
			api.performance(),
			api.violations(input),
			api.cleanliness(),
			api.dailyMinutes(paged),
			api.socialIssues(),
			api.timeline(),
			api.externalEvaluation(),
		]);
		return {
			generatedAt: new Date().toISOString(),
			timeZone: "Asia/Jakarta" as const,
			period: resolved.state === "ready" ? resolved.data.period : null,
			availablePeriods:
				resolved.state === "ready" ? resolved.data.available : [],
			sections: {
				organization,
				activities,
				timeline,
				attendance,
				performance,
				points,
				socialIssues,
				violations,
				cleanliness,
				dailyMinutes,
				externalEvaluation,
			},
		};
	}

	return { ...api, overview };
}
export type DitmawaDashboard = ReturnType<typeof createDitmawaDashboard>;
