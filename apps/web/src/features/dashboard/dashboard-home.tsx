"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import {
	CalendarCheck,
	CalendarDays,
	ChevronRight,
	ClipboardCheck,
	Download,
	ExternalLink,
	Hourglass,
	Megaphone,
	Percent,
	Sparkles,
	UserCheck,
	Users,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { formatEventTime } from "@/components/event-feedback";
import {
	DateBadge,
	DetailList,
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	Segmented,
	type Tone,
} from "@/components/native/list";
import { Page, PageBanner } from "@/components/native/page";
import { useUrlTab } from "@/components/page-subnav";
import { Button } from "@/components/ui/button";
import { safeBroadcastLink } from "@/features/broadcast/public";
import { triggerCsvDownload } from "@/features/penilaian/public";
import { trpc, trpcClient } from "@/utils/trpc";
import { useOnline } from "./use-online";

type Mode = "personal" | "management";
type Broadcast = Awaited<
	ReturnType<typeof trpcClient.broadcast.latest.query>
>[number];
type SheetId = "assessment" | "attendance" | "committee" | null;

const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const timeFormatter = new Intl.DateTimeFormat("id-ID", {
	weekday: "short",
	hour: "2-digit",
	minute: "2-digit",
	timeZone: "Asia/Jakarta",
});
const endFormatter = new Intl.DateTimeFormat("id-ID", {
	hour: "2-digit",
	minute: "2-digit",
	timeZone: "Asia/Jakarta",
});
const relative = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

function ago(value: string) {
	const minutes = Math.round((new Date(value).getTime() - Date.now()) / 60000);
	if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
	const hours = Math.round(minutes / 60);
	if (Math.abs(hours) < 24) return relative.format(hours, "hour");
	return relative.format(Math.round(hours / 24), "day");
}

/**
 * Beranda (Design System 2.0): greeting app bar, a 2×2 summary grid whose
 * tiles open detail sheets, then the nearest schedule, latest announcements
 * and committees as dense lists. Personal history moved to Profil.
 */
export function DashboardHome({
	firstName,
	roleLabel,
	isParticipant,
	isDt,
	canManage,
	canManageBroadcast,
	canAccessPenilaian,
}: {
	firstName: string;
	roleLabel: string;
	isParticipant: boolean;
	isDt: boolean;
	canManage: boolean;
	canManageBroadcast: boolean;
	canAccessPenilaian: boolean;
}) {
	const online = useOnline();
	const [urlMode, setUrlMode] = useUrlTab<Mode>(
		canManage ? ["personal", "management"] : ["personal"],
		canManage ? "management" : "personal",
		"mode",
	);
	const [mode, setModeState] = useState<Mode>(canManage ? urlMode : "personal");
	const setMode = (next: Mode) => {
		setModeState(next);
		setUrlMode(next);
	};
	const personal = mode === "personal";

	return (
		<Page
			className="n-home"
			title={`Halo, ${firstName}`}
			subtitle={roleLabel}
			toolbar={
				canManage ? (
					<Segmented<Mode>
						label="Cakupan ringkasan"
						value={mode}
						onChange={setMode}
						options={[
							{ value: "personal", label: "Pribadi" },
							{ value: "management", label: "Organisasi" },
						]}
					/>
				) : undefined
			}
			banner={
				online ? undefined : (
					<PageBanner>
						Kamu sedang offline. Informasi yang tampil bisa belum terbaru.
					</PageBanner>
				)
			}
		>
			<Summary mode={mode} canOpenPenilaian={canManage || canAccessPenilaian} />
			<UpcomingEvents />
			{!isDt && <LatestBroadcasts canManage={canManageBroadcast} />}
			{personal && isParticipant && <Committees />}
		</Page>
	);
}

/* ── Summary grid ─────────────────────────────────────────────────────── */

type Tile = {
	id: Exclude<SheetId, null>;
	label: string;
	value: string | null;
	caption: string | null;
	tone: Tone;
	icon: ReactNode;
	loading: boolean;
};

function Summary({
	mode,
	canOpenPenilaian,
}: {
	mode: Mode;
	canOpenPenilaian: boolean;
}) {
	const personal = mode === "personal";
	const [sheet, setSheet] = useState<SheetId>(null);
	const [csv, setCsv] = useState<{ busy: boolean; error: string | null }>({
		busy: false,
		error: null,
	});
	const assessment = useQuery({
		...trpc.penilaian.dashboardSummary.queryOptions({ mode }),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const attendance = useQuery({
		...trpc.attendance.ownDashboardSummary.queryOptions(),
		enabled: personal,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const committee = useQuery({
		...trpc.committee.ownMemberships.queryOptions(),
		enabled: personal,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const summary = assessment.data;
	const forbidden =
		assessment.error instanceof TRPCClientError &&
		assessment.error.data?.code === "FORBIDDEN";
	const assessmentMessage = assessment.error
		? forbidden
			? "Kamu belum memiliki izin melihat ringkasan penilaian."
			: "Data penilaian belum dapat dimuat."
		: summary && "message" in summary
			? summary.message
			: null;
	const personalScore =
		summary?.mode === "personal" &&
		summary.state === "ready" &&
		summary.finalScore !== null
			? summary
			: null;
	const management =
		summary?.mode === "management" && summary.state === "ready_summary"
			? summary
			: null;
	const att = attendance.data?.state === "ready" ? attendance.data : null;
	const attendancePct =
		att && att.eventCount > 0
			? Math.round((att.attendedCount / att.eventCount) * 100)
			: null;
	const threshold =
		personalScore?.thresholdStatus === "MEMENUHI_STANDAR"
			? "Memenuhi standar"
			: personalScore?.thresholdStatus === "PERLU_PENINGKATAN"
				? "Perlu peningkatan"
				: personalScore
					? "Nilai final"
					: null;

	const tiles: Tile[] = personal
		? [
				{
					id: "assessment",
					label: "Nilai akhir",
					value:
						personalScore?.finalScore != null
							? number.format(personalScore.finalScore)
							: null,
					caption: threshold ?? (assessmentMessage ? "Belum tersedia" : null),
					tone: "primary",
					icon: <ClipboardCheck />,
					loading: assessment.isPending,
				},
				{
					id: "attendance",
					label: "Kehadiran",
					value: att ? `${att.attendedCount}/${att.eventCount}` : null,
					caption:
						attendancePct !== null
							? `${attendancePct}% hadir`
							: attendance.error || attendance.data
								? "Belum tersedia"
								: null,
					tone: "accent",
					icon: <UserCheck />,
					loading: attendance.isPending,
				},
				{
					id: "attendance",
					label: "Poin kehadiran",
					value: att ? number.format(att.totalPoints) : null,
					caption: att ? (att.periodName ?? "Periode berjalan") : null,
					tone: "warning",
					icon: <Sparkles />,
					loading: attendance.isPending,
				},
				{
					id: "committee",
					label: "Kepanitiaan",
					value:
						committee.data != null
							? String(committee.data.totalCommittees)
							: null,
					caption: committee.data ? "aktif" : null,
					tone: "success",
					icon: <Users />,
					loading: committee.isPending,
				},
			]
		: [
				{
					id: "assessment",
					label: "Rata-rata nilai",
					value:
						management?.averageScore != null
							? number.format(management.averageScore)
							: null,
					caption: management
						? management.isFinalized
							? "Periode final"
							: "Pra-final"
						: assessmentMessage
							? "Belum tersedia"
							: null,
					tone: "primary",
					icon: <ClipboardCheck />,
					loading: assessment.isPending,
				},
				{
					id: "assessment",
					label: "Kelengkapan",
					value: management
						? `${number.format(management.completionPercentage)}%`
						: null,
					caption: null,
					tone: "info",
					icon: <Percent />,
					loading: assessment.isPending,
				},
				{
					id: "assessment",
					label: "SR dinilai",
					value: management ? String(management.assessedCount) : null,
					caption: null,
					tone: "success",
					icon: <UserCheck />,
					loading: assessment.isPending,
				},
				{
					id: "assessment",
					label: "Belum dinilai",
					value: management ? String(management.unassessedCount) : null,
					caption: null,
					tone: "warning",
					icon: <Hourglass />,
					loading: assessment.isPending,
				},
			];

	const download = personalScore
		? async () => {
				setCsv({ busy: true, error: null });
				try {
					const result = await trpcClient.penilaian.exportRecapCsv.query({
						evaluationPeriodId: personalScore.periodId,
						aggregateOnly: false,
					});
					triggerCsvDownload(result.filename, result.content);
					setCsv({ busy: false, error: null });
				} catch (error) {
					setCsv({
						busy: false,
						error:
							error instanceof Error
								? error.message
								: "Rekap pribadi belum dapat diunduh saat ini.",
					});
				}
			}
		: null;

	const assessmentRows: Array<{ label: string; value: ReactNode }> =
		personalScore
			? [
					{
						label: "Nilai akhir",
						value: number.format(personalScore.finalScore ?? 0),
					},
					{ label: "Status", value: threshold },
					{
						label: "Kelengkapan",
						value: `${number.format(personalScore.completionPercentage)}%`,
					},
					...(
						[
							["Event tahunan", personalScore.components.annualWeighted],
							["Event bulanan", personalScore.components.monthlyWeighted],
							["Event mingguan", personalScore.components.weeklyWeighted],
							[
								"Penilaian departemen",
								personalScore.components.departmentWeighted,
							],
							["Evaluasi GForm", personalScore.components.gformWeighted],
						] as const
					)
						.filter(([, value]) => value !== null)
						.map(([label, value]) => ({
							label,
							value: number.format(value ?? 0),
						})),
					...(personalScore.components.externalScoreAverage !== null
						? [
								{
									label: "Kegiatan eksternal",
									value: `${number.format(personalScore.components.externalScoreAverage)}/50`,
								},
							]
						: []),
					{
						label: "Poin kehadiran",
						value: `${number.format(personalScore.attendancePointsTotal)} poin`,
					},
					{
						label: "Penyesuaian poin",
						value: `${personalScore.netAdjustmentPoints > 0 ? "+" : ""}${number.format(personalScore.netAdjustmentPoints)} poin`,
					},
				]
			: management
				? [
						...(management.averageScore !== null
							? [
									{
										label: "Rata-rata nilai SR",
										value: number.format(management.averageScore),
									},
								]
							: []),
						{
							label: "Kelengkapan",
							value: `${number.format(management.completionPercentage)}%`,
						},
						{ label: "Sudah dinilai", value: `${management.assessedCount} SR` },
						{
							label: "Belum dinilai",
							value: `${management.unassessedCount} SR`,
						},
						{
							label: "Status periode",
							value: management.isFinalized ? "Final" : "Berjalan (pra-final)",
						},
					]
				: [];

	return (
		<section aria-labelledby="home-summary" className="flex flex-col gap-3">
			<SectionLabel id="home-summary">
				{personal ? "Ringkasan kamu" : "Ringkasan organisasi"}
			</SectionLabel>
			<div className="n-metrics">
				{tiles.map((tile) => (
					<button
						key={tile.label}
						type="button"
						className="n-metric"
						onClick={() => setSheet(tile.id)}
						aria-busy={tile.loading || undefined}
					>
						<span
							className="n-metric-icon"
							data-tone={tile.tone}
							aria-hidden="true"
						>
							{tile.icon}
						</span>
						<span className="n-metric-value">
							{tile.loading ? (
								<span className="n-skel n-skel-line" />
							) : (
								(tile.value ?? "—")
							)}
						</span>
						<span className="n-metric-label">{tile.label}</span>
						{tile.caption && !tile.loading && (
							<span className="n-metric-caption">{tile.caption}</span>
						)}
					</button>
				))}
			</div>

			<BottomSheet
				open={sheet === "assessment"}
				onOpenChange={(open) => !open && setSheet(null)}
				title={personal ? "Penilaian kamu" : "Penilaian organisasi"}
				description={summary?.periodName ?? undefined}
				footer={
					download || canOpenPenilaian ? (
						<>
							{download && (
								<Button
									variant="outline"
									loading={csv.busy}
									leftIcon={<Download size={16} aria-hidden="true" />}
									onClick={() => void download()}
								>
									Unduh CSV
								</Button>
							)}
							{canOpenPenilaian && (
								<Link href="/penilaian" className="n-sheet-link">
									Buka Penilaian
									<ChevronRight aria-hidden="true" />
								</Link>
							)}
						</>
					) : undefined
				}
			>
				{assessment.isPending ? (
					<ListSkeleton rows={3} label="Memuat penilaian…" />
				) : assessmentRows.length > 0 ? (
					<DetailList items={assessmentRows} />
				) : (
					<p className="n-message-desc">
						{assessmentMessage ?? "Data penilaian belum tersedia."}
					</p>
				)}
				{csv.error && (
					<p role="alert" className="n-inline-error">
						{csv.error}
					</p>
				)}
			</BottomSheet>

			<BottomSheet
				open={sheet === "attendance"}
				onOpenChange={(open) => !open && setSheet(null)}
				title="Kehadiran kamu"
				description={attendance.data?.periodName ?? "Periode menjabat"}
				footer={
					<Link href="/profile" className="n-sheet-link">
						Lihat riwayat
						<ChevronRight aria-hidden="true" />
					</Link>
				}
			>
				{attendance.isPending ? (
					<ListSkeleton rows={3} label="Memuat kehadiran…" />
				) : att ? (
					<>
						<div
							className="n-meter"
							role="img"
							aria-label={`${att.attendedCount} hadir, ${att.absentCount} tidak hadir dari ${att.eventCount} kegiatan`}
						>
							<span
								data-tone="success"
								style={{ flexGrow: att.attendedCount }}
							/>
							<span data-tone="danger" style={{ flexGrow: att.absentCount }} />
							<span
								style={{
									flexGrow: Math.max(
										0,
										att.eventCount - att.attendedCount - att.absentCount,
									),
								}}
							/>
						</div>
						<DetailList
							items={[
								{ label: "Kegiatan relevan", value: att.eventCount },
								{ label: "Hadir", value: att.attendedCount },
								{ label: "Tidak hadir", value: att.absentCount },
								{
									label: "Total poin",
									value: `${number.format(att.totalPoints)} poin`,
								},
							]}
						/>
					</>
				) : (
					<p className="n-message-desc">
						{attendance.error
							? "Ringkasan kehadiran pribadi belum dapat dimuat."
							: attendance.data && "message" in attendance.data
								? attendance.data.message
								: "Ringkasan kehadiran belum tersedia."}
					</p>
				)}
			</BottomSheet>

			<BottomSheet
				open={sheet === "committee"}
				onOpenChange={(open) => !open && setSheet(null)}
				title="Kepanitiaan aktif"
			>
				{committee.isPending ? (
					<ListSkeleton rows={2} label="Memuat kepanitiaan…" />
				) : committee.error ? (
					<p role="alert" className="n-message-desc">
						Data keaktifan kepanitiaan belum dapat dimuat.
					</p>
				) : (committee.data?.items.length ?? 0) === 0 ? (
					<p className="n-message-desc">
						Belum terdaftar pada kepanitiaan apa pun di periode ini.
					</p>
				) : (
					<CommitteeList items={committee.data?.items ?? []} />
				)}
			</BottomSheet>
		</section>
	);
}

/* ── Nearest schedule ─────────────────────────────────────────────────── */

function UpcomingEvents() {
	const query = useQuery({
		...trpc.attendance.list.queryOptions({ visibility: "NON_ARCHIVED" }),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	if (query.error?.data?.code === "FORBIDDEN") return null;
	const now = Date.now();
	const events =
		query.data?.events
			.filter(
				(event) =>
					event.status === "PUBLISHED" &&
					event.visibility === "VISIBLE" &&
					new Date(event.startsAt).getTime() >= now,
			)
			.sort(
				(first, second) =>
					new Date(first.startsAt).getTime() -
					new Date(second.startsAt).getTime(),
			)
			.slice(0, 4) ?? [];

	return (
		<section aria-labelledby="home-upcoming" className="flex flex-col gap-3">
			<SectionLabel
				id="home-upcoming"
				action={
					<Link href="/events" className="n-text-action">
						Semua
					</Link>
				}
			>
				Jadwal terdekat
			</SectionLabel>
			{query.isPending ? (
				<ListSkeleton rows={2} label="Memuat jadwal…" />
			) : query.error ? (
				<ListMessage
					alert
					tone="danger"
					icon={<CalendarDays aria-hidden="true" />}
					title="Jadwal belum bisa dimuat"
					action={
						<Button variant="outline" onClick={() => query.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			) : events.length === 0 ? (
				<ListMessage
					icon={<CalendarCheck aria-hidden="true" />}
					title="Belum ada jadwal mendatang"
					description="Kegiatan yang dipublikasikan untukmu akan muncul di sini."
				/>
			) : (
				<ListGroup label="Jadwal terdekat">
					{events.map((event) => (
						<ListRow
							key={event.id}
							leading={<DateBadge value={event.startsAt} />}
							tone="primary"
							title={event.title}
							supporting={`${timeFormatter.format(new Date(event.startsAt))}–${endFormatter.format(new Date(event.endsAt))} WIB`}
							href={`/events/${event.id}` as Route}
							chevron
						/>
					))}
				</ListGroup>
			)}
		</section>
	);
}

/* ── Latest announcements ─────────────────────────────────────────────── */

function LatestBroadcasts({ canManage }: { canManage: boolean }) {
	const [open, setOpen] = useState<Broadcast | null>(null);
	const query = useQuery({
		...trpc.broadcast.latest.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const items = (query.data ?? []).slice(0, 3);
	const link = open ? safeBroadcastLink(open.linkUrl) : null;

	return (
		<section aria-labelledby="home-broadcasts" className="flex flex-col gap-3">
			<SectionLabel
				id="home-broadcasts"
				action={
					<Link href="/broadcasts" className="n-text-action">
						{canManage ? "Kelola" : "Semua"}
					</Link>
				}
			>
				Pengumuman
			</SectionLabel>
			{query.isPending ? (
				<ListSkeleton rows={2} label="Memuat pengumuman…" />
			) : query.error ? (
				<ListMessage
					alert
					tone="danger"
					icon={<Megaphone aria-hidden="true" />}
					title="Pengumuman belum bisa dimuat"
					action={
						<Button variant="outline" onClick={() => query.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			) : items.length === 0 ? (
				<ListMessage
					icon={<Megaphone aria-hidden="true" />}
					title="Belum ada pengumuman aktif"
				/>
			) : (
				<ListGroup label="Pengumuman terbaru">
					{items.map((item) => (
						<ListRow
							key={item.id}
							leading={<Megaphone />}
							tone="info"
							title={item.title}
							supporting={`${ago(item.publishedAt)} · ${item.content}`}
							onClick={() => setOpen(item)}
						/>
					))}
				</ListGroup>
			)}
			<BottomSheet
				open={open !== null}
				onOpenChange={(next) => !next && setOpen(null)}
				title={open?.title ?? "Pengumuman"}
				description={
					open
						? `${open.creatorName} · ${formatEventTime(open.publishedAt)}`
						: undefined
				}
				footer={
					link ? (
						<a
							href={link}
							target="_blank"
							rel="noopener noreferrer"
							className="n-sheet-link"
						>
							Buka tautan
							<ExternalLink aria-hidden="true" />
						</a>
					) : undefined
				}
			>
				<p className="n-prose">{open?.content}</p>
			</BottomSheet>
		</section>
	);
}

/* ── Committees ───────────────────────────────────────────────────────── */

type Membership = {
	committeeId: string;
	committeeName: string;
	divisionName: string;
	positionCode: string;
};

function CommitteeList({ items }: { items: Membership[] }) {
	return (
		<ListGroup label="Kepanitiaan">
			{items.map((item) => (
				<ListRow
					key={`${item.committeeId}:${item.divisionName}:${item.positionCode}`}
					leading={<Users />}
					tone="success"
					title={item.committeeName}
					supporting={`Divisi ${item.divisionName}`}
					meta={item.positionCode}
				/>
			))}
		</ListGroup>
	);
}

function Committees() {
	const query = useQuery({
		...trpc.committee.ownMemberships.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const items = query.data?.items ?? [];
	// The summary tile already says "0"; an empty section adds no information.
	if (query.isPending || query.error || items.length === 0) return null;
	return (
		<section aria-labelledby="home-committees" className="flex flex-col gap-3">
			<SectionLabel id="home-committees">Kepanitiaan</SectionLabel>
			<CommitteeList items={items} />
		</section>
	);
}
