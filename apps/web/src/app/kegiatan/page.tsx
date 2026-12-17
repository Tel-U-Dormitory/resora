"use client";

import { CalendarDots, ClockCounterClockwise, QrCode } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ListRow } from "@resora/ui/components/list-row";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { formatTimingLabel } from "@/features/attendance/public";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type KegiatanSegment = "agenda" | "riwayat";
type HistoryFilter = "ALL" | "ON_TIME" | "LATE";

interface HistoryDetailItem {
	id: string;
	eventTitle: string;
	attendanceAt: string | null;
	timingClass: string | null;
	source: string | null;
	presence: string;
}

function KegiatanContent() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const { access } = useAccess();

	const initialSeg =
		searchParams.get("segmen") === "riwayat" ? "riwayat" : "agenda";
	const [segment, setSegment] = React.useState<KegiatanSegment>(initialSeg);
	const [historyFilter, setHistoryFilter] =
		React.useState<HistoryFilter>("ALL");
	const [limit, setLimit] = React.useState(25);
	const [selectedHistory, setSelectedHistory] =
		React.useState<HistoryDetailItem | null>(null);

	const canScan = hasPermission(access, "attendance.scan");
	const canSubmitExcuse = hasPermission(access, "excuse.submit");

	const eventsQuery = useQuery({
		...trpc.attendance.list.queryOptions({}),
		enabled: access.authenticated && segment === "agenda",
		retry: false,
	});

	const historyQuery = useQuery({
		...trpc.attendance.ownHistory.queryOptions({ limit, offset: 0 }),
		enabled: access.authenticated && segment === "riwayat",
		retry: false,
	});

	const excusesQuery = useQuery({
		...trpc.attendance.listMyExcuseRequests.queryOptions(),
		enabled: access.authenticated && segment === "riwayat" && canSubmitExcuse,
		retry: false,
	});

	const historyItems = (historyQuery.data?.items ?? []).filter((item) => {
		if (historyFilter === "ALL") return true;
		return item.timingClass === historyFilter;
	});

	return (
		<div className="flex flex-col gap-5" data-testid="screen-KGT-01">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h1 className="rs-text-display text-[var(--rs-ink)]">
					Kegiatan
					<span className="text-[var(--rs-accent)]" aria-hidden="true">
						.
					</span>
				</h1>
				{canScan && (
					<Button
						variant="primary"
						size="sm"
						leadingIcon={<QrCode size={16} />}
						onClick={() => router.push("/scan" as Route)}
					>
						Scan
					</Button>
				)}
			</div>

			<Segmented
				ariaLabel="Segmen kegiatan"
				value={segment}
				onValueChange={(next) => {
					setSegment(next);
					router.replace(
						(next === "riwayat"
							? "/kegiatan?segmen=riwayat"
							: "/kegiatan") as Route,
					);
				}}
				options={[
					{ value: "agenda", label: "Agenda" },
					{ value: "riwayat", label: "Riwayat" },
				]}
			/>

			{segment === "agenda" && (
				<Card padding="none" className="p-2">
					{eventsQuery.isLoading ? (
						<>
							<SkeletonRow />
							<SkeletonRow />
						</>
					) : (eventsQuery.data?.events.length ?? 0) === 0 ? (
						<EmptyState
							illustration={<CalendarDots size={44} weight="duotone" />}
							title="Belum ada kegiatan terjadwal"
							description="Kegiatan yang mengundang kamu atau berada dalam lingkup kelola akan muncul di sini."
						/>
					) : (
						eventsQuery.data?.events.map((ev) => (
							<ListRow
								key={ev.id}
								leading={<CalendarDots size={20} />}
								title={ev.title}
								meta={`${new Date(ev.startsAt).toLocaleString("id-ID")} · ${ev.status}`}
								trailing={
									<Badge
										tone={
											ev.status === "PUBLISHED"
												? "success"
												: ev.status === "CLOSED"
													? "neutral"
													: "warning"
										}
									>
										{ev.status === "PUBLISHED"
											? "Terbit"
											: ev.status === "CLOSED"
												? "Selesai"
												: "Draf"}
									</Badge>
								}
								showChevron
								onPress={() => router.push(`/kegiatan/${ev.id}` as Route)}
							/>
						))
					)}
				</Card>
			)}

			{/* ABS-06: Riwayat kehadiran & izin */}
			{segment === "riwayat" && (
				<div className="flex flex-col gap-4" data-testid="screen-ABS-06">
					<div className="flex flex-wrap items-center gap-2">
						<Chip
							selected={historyFilter === "ALL"}
							onSelectedChange={() => setHistoryFilter("ALL")}
						>
							Semua
						</Chip>
						<Chip
							selected={historyFilter === "ON_TIME"}
							onSelectedChange={() => setHistoryFilter("ON_TIME")}
						>
							Tepat waktu
						</Chip>
						<Chip
							selected={historyFilter === "LATE"}
							onSelectedChange={() => setHistoryFilter("LATE")}
						>
							Terlambat
						</Chip>
					</div>

					<Card padding="none" className="p-2">
						{historyQuery.isLoading ? (
							<>
								<SkeletonRow />
								<SkeletonRow />
							</>
						) : historyItems.length === 0 ? (
							<EmptyState
								illustration={
									<ClockCounterClockwise size={44} weight="duotone" />
								}
								title="Belum ada riwayat kehadiran"
								description="Kehadiran kamu setelah memindai QR atau dicatat manual akan muncul di daftar ini."
							/>
						) : (
							<>
								{historyItems.map((item) => {
									const timing = formatTimingLabel(
										item.timingClass ?? item.presence,
									);
									const rowKey = item.attendanceId ?? item.event.id;
									return (
										<ListRow
											key={rowKey}
											leading={<ClockCounterClockwise size={20} />}
											title={item.event.title}
											meta={
												item.attendanceAt
													? `${new Date(item.attendanceAt).toLocaleString("id-ID")} · ${item.source ?? "—"}`
													: `${new Date(item.event.startsAt).toLocaleString("id-ID")} · ${item.presence}`
											}
											trailing={<Badge tone={timing.tone}>{timing.label}</Badge>}
											showChevron
											onPress={() =>
												setSelectedHistory({
													id: rowKey,
													eventTitle: item.event.title,
													attendanceAt: item.attendanceAt,
													timingClass: item.timingClass,
													source: item.source,
													presence: item.presence,
												})
											}
										/>
									);
								})}
								{historyQuery.data?.nextOffset !== null &&
									historyQuery.data?.nextOffset !== undefined && (
									<div className="flex justify-center py-3">
										<Button
											variant="secondary"
											size="sm"
											onClick={() => setLimit((prev) => prev + 25)}
										>
											Muat lagi
										</Button>
									</div>
								)}
							</>
						)}
					</Card>

					{canSubmitExcuse ? (
						<Card>
							<CardHeader eyebrow="IZIN SAYA" title="Pengajuan izin kehadiran" />
							<CardBody>
								{excusesQuery.isLoading ? (
									<SkeletonRow />
								) : (excusesQuery.data?.length ?? 0) === 0 ? (
									<p className="rs-text-callout text-[var(--rs-ink-muted)]">
										Belum ada pengajuan izin yang kamu kirim.
									</p>
								) : (
									excusesQuery.data?.map((ex) => (
										<ListRow
											key={ex.id}
											title={ex.eventTitle}
											meta={`${ex.excuseKind} · ${ex.reason}`}
											trailing={
												<Badge
													tone={
														ex.status === "APPROVED"
															? "success"
															: ex.status === "REJECTED"
																? "danger"
																: "warning"
													}
												>
													{ex.status === "APPROVED"
														? "Disetujui"
														: ex.status === "REJECTED"
															? "Ditolak"
															: "Menunggu"}
												</Badge>
											}
										/>
									))
								)}
							</CardBody>
						</Card>
					) : (
						<Card>
							<CardHeader eyebrow="IZIN KEHADIRAN" title="Belum tersedia" />
							<CardBody>
								<p className="rs-text-callout text-[var(--rs-ink-muted)]">
									Pengajuan izin kehadiran di backend saat ini hanya terbuka
									untuk Senior Resident (dicatat di docs-impl/backlog.md).
								</p>
							</CardBody>
						</Card>
					)}
				</div>
			)}

			{/* ABS-07: Detail kehadiran saya */}
			<Sheet
				open={selectedHistory !== null}
				onOpenChange={(open) => {
					if (!open) setSelectedHistory(null);
				}}
				side="bottom"
				title={selectedHistory?.eventTitle ?? "Detail kehadiran"}
				description="Rincian catatan kehadiran kamu pada kegiatan ini."
				footer={
					<Button
						variant="primary"
						onClick={() => setSelectedHistory(null)}
					>
						Tutup
					</Button>
				}
			>
				{selectedHistory && (
					<dl className="grid grid-cols-2 gap-3 rs-text-callout">
						<dt className="text-[var(--rs-ink-muted)]">Status ketepatan</dt>
						<dd className="font-bold text-[var(--rs-ink)]">
							{
								formatTimingLabel(
									selectedHistory.timingClass ?? selectedHistory.presence,
								).label
							}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Waktu hadir</dt>
						<dd className="rs-tabular font-bold text-[var(--rs-ink)]">
							{selectedHistory.attendanceAt
								? new Date(selectedHistory.attendanceAt).toLocaleString("id-ID")
								: "—"}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Metode pencatatan</dt>
						<dd className="font-bold text-[var(--rs-ink)]">
							{selectedHistory.source === "QR"
								? "Scan QR"
								: selectedHistory.source === "MANUAL"
									? "Manual"
									: "—"}
						</dd>
					</dl>
				)}
			</Sheet>
		</div>
	);
}

export default function KegiatanPage() {
	return (
		<RouteGuard title="Kegiatan">
			<React.Suspense fallback={<SkeletonRow />}>
				<KegiatanContent />
			</React.Suspense>
		</RouteGuard>
	);
}
