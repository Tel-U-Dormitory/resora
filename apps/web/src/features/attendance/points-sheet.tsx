"use client";

import { ClockCounterClockwise } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { ListRow } from "@resora/ui/components/list-row";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { manualErrorMessage } from "@/features/attendance/manual-category";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

export interface PointsActivity {
	eventId: string;
	title: string;
	startsAt: string | Date;
	attendanceStatus: string;
	points: number | null;
	maximumPoints: number | null;
	isCorrected: boolean;
	/** Tanggal kegiatan ada di periode penilaian yang terkunci. */
	isLocked: boolean;
}

const STATUS_LABEL: Record<string, string> = {
	EARLY: "Hadir lebih awal",
	ON_TIME: "Hadir tepat waktu",
	LATE: "Terlambat",
	ABSENT: "Tidak hadir",
	EXCUSED_5K: "Izin 5K",
	EXCUSED_NON_5K: "Izin non-5K",
};

const dateTime = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Jakarta",
});

const dateOnly = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeZone: "Asia/Jakarta",
});

function statusLabel(activity: PointsActivity) {
	return STATUS_LABEL[activity.attendanceStatus] ?? "Belum tercatat";
}

/** Rincian poin satu SR per kegiatan; HCO dapat mengoreksinya (Pedoman §7.5). */
export function PointsSheet({
	periodId,
	member,
	canCorrect,
	isSelf,
	onClose,
}: {
	periodId: string;
	member: { userId: string; name: string; activities: PointsActivity[] };
	canCorrect: boolean;
	isSelf: boolean;
	onClose: () => void;
}) {
	const [eventId, setEventId] = React.useState<string | null>(null);
	const activity = member.activities.find((a) => a.eventId === eventId);

	return (
		<Sheet
			open
			onOpenChange={(open) => !open && onClose()}
			side="right"
			title={activity ? activity.title : member.name}
			description={
				activity
					? `${member.name} · ${dateOnly.format(new Date(activity.startsAt))}`
					: "Poin per kegiatan"
			}
		>
			{activity ? (
				<ActivityPoints
					key={activity.eventId}
					periodId={periodId}
					userId={member.userId}
					activity={activity}
					canCorrect={canCorrect && !isSelf}
					onBack={() => setEventId(null)}
				/>
			) : (
				<div className="flex flex-col gap-3" data-testid="points-detail">
					{canCorrect && isSelf && (
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							Poinmu sendiri hanya bisa dikoreksi oleh HCO lain.
						</p>
					)}
					{member.activities.length === 0 ? (
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							Belum ada kegiatan yang dihitung untuk SR ini.
						</p>
					) : (
						<div className="flex flex-col">
							{member.activities.map((item) => (
								<ListRow
									key={item.eventId}
									title={item.title}
									meta={`${dateOnly.format(new Date(item.startsAt))} · ${statusLabel(item)}`}
									onPress={() => setEventId(item.eventId)}
									data-testid={`points-activity-${item.eventId}`}
									trailing={
										<span className="flex items-center gap-2">
											{item.isCorrected && <Badge tone="info">Dikoreksi</Badge>}
											<span className="rs-text-item rs-tabular text-[var(--rs-ink)]">
												{item.points ?? "—"}/{item.maximumPoints}
											</span>
										</span>
									}
								/>
							))}
						</div>
					)}
				</div>
			)}
		</Sheet>
	);
}

function ActivityPoints({
	periodId,
	userId,
	activity,
	canCorrect,
	onBack,
}: {
	periodId: string;
	userId: string;
	activity: PointsActivity;
	canCorrect: boolean;
	onBack: () => void;
}) {
	const queryClient = useQueryClient();
	const maximum = activity.maximumPoints ?? 0;
	const [points, setPoints] = React.useState(String(activity.points ?? 0));
	const [reason, setReason] = React.useState("");
	const [error, setError] = React.useState<string | null>(null);
	const mutation = useMutation(trpc.attendance.correctPoints.mutationOptions());
	const historyQuery = useQuery({
		...trpc.attendance.adjustmentHistory.queryOptions({
			eventId: activity.eventId,
			userId,
		}),
		retry: false,
	});

	async function save(next: number | null) {
		setError(null);
		if (next !== null && !(next >= 0 && next <= maximum)) {
			setError(`Isi poin antara 0 dan ${maximum}.`);
			return;
		}
		if (reason.trim().length < 3) {
			setError("Isi alasan minimal 3 karakter.");
			return;
		}
		try {
			const result = await mutation.mutateAsync({
				periodId,
				eventId: activity.eventId,
				userId,
				points: next,
				reason: reason.trim(),
			});
			setPoints(String(result.points ?? 0));
		} catch (cause) {
			setError(
				manualErrorMessage(cause instanceof Error ? cause.message : undefined),
			);
			return;
		}
		setReason("");
		notify.success(
			next === null
				? "Poin kembali mengikuti aturan."
				: "Poin dikoreksi dan tercatat.",
		);
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: [["attendance"]] }),
			queryClient.invalidateQueries({ queryKey: [["penilaian"]] }),
		]);
	}

	const history = historyQuery.data ?? [];

	return (
		<div className="flex flex-col gap-5">
			<div className="flex items-end justify-between gap-3">
				<div>
					<p className="rs-text-caption text-[var(--rs-ink-muted)]">
						{statusLabel(activity)}
					</p>
					<p
						className="rs-text-stat rs-tabular text-[var(--rs-ink)]"
						data-testid="points-current"
					>
						{activity.points ?? "—"}
						<span className="rs-text-support text-[var(--rs-ink-muted)]">
							{" "}
							dari {maximum}
						</span>
					</p>
				</div>
				{activity.isCorrected && <Badge tone="info">Dikoreksi</Badge>}
			</div>

			{activity.isLocked ? (
				<p
					className="rs-text-support text-[var(--rs-ink-muted)]"
					data-testid="points-locked"
				>
					Periode penilaian kegiatan ini sudah dikunci. Poin bisa dikoreksi
					setelah Kadep HCO atau Superadmin membuka revisi.
				</p>
			) : (
				canCorrect && (
					<form
						className="flex flex-col gap-4"
						noValidate
						onSubmit={(e) => {
							e.preventDefault();
							void save(points.trim() === "" ? Number.NaN : Number(points));
						}}
					>
						<TextField
							id="points-value"
							label="Poin baru"
							type="number"
							min={0}
							max={maximum}
							step="any"
							value={points}
							onChange={(e) => setPoints(e.target.value)}
							data-testid="points-input"
						/>
						<TextAreaField
							id="points-reason"
							label="Alasan (wajib)"
							rows={2}
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							placeholder="Contoh: Bukti hadir baru diterima."
							data-testid="points-reason"
						/>
						{error && (
							<p
								role="alert"
								className="rs-text-support rounded-rs-md bg-[var(--rs-danger-bg)] px-3 py-2.5 text-[var(--rs-danger-ink)]"
							>
								{error}
							</p>
						)}
						<div className="grid auto-cols-fr grid-flow-col gap-2">
							{activity.isCorrected && (
								<Button
									type="button"
									variant="secondary"
									disabled={mutation.isPending}
									onClick={() => void save(null)}
									data-testid="points-restore"
								>
									Kembalikan ke aturan
								</Button>
							)}
							<Button
								type="submit"
								variant="primary"
								loading={mutation.isPending}
								data-testid="points-save"
							>
								Simpan koreksi
							</Button>
						</div>
					</form>
				)
			)}

			{historyQuery.isLoading ? (
				<SkeletonRow />
			) : historyQuery.isError ? (
				<p className="rs-text-support text-[var(--rs-danger-ink)]">
					Riwayat koreksi gagal dimuat.
				</p>
			) : (
				history.length > 0 && (
					<section aria-label="Riwayat koreksi" data-testid="points-history">
						<h3 className="rs-text-label flex items-center gap-2 text-[var(--rs-ink-muted)]">
							<ClockCounterClockwise size={16} aria-hidden="true" />
							Riwayat koreksi
						</h3>
						<ul className="flex flex-col divide-y divide-[var(--rs-line)]">
							{history.map((row) => (
								<li key={row.id} className="py-3">
									<p className="rs-text-item rs-tabular text-[var(--rs-ink)]">
										{row.kind === "EXCUSE"
											? "Status izin diubah"
											: row.points === null
												? "Kembali mengikuti aturan"
												: `Poin ${String(row.beforeState.points ?? "—")} → ${row.points}`}
									</p>
									<p className="rs-text-support text-[var(--rs-ink)]">
										{row.reason}
									</p>
									<p className="rs-text-meta text-[var(--rs-ink-muted)]">
										{row.actorName} · {dateTime.format(new Date(row.createdAt))}
									</p>
								</li>
							))}
						</ul>
					</section>
				)
			)}

			<Button type="button" variant="ghost" onClick={onBack}>
				Lihat semua kegiatan
			</Button>
		</div>
	);
}
