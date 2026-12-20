"use client";

import { CheckCircle, Star } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { trpc } from "@/utils/trpc";

export interface EventEvaluationCardProps {
	eventId: string;
	enabled: boolean;
}

/**
 * Titik masuk penilaian rekan pada halaman detail kegiatan (`/kegiatan/[id]`).
 * Muncul setelah kegiatan selesai bila pengguna punya target rekan untuk dinilai.
 * Bila kegiatan baru selesai dan belum tersinkron ke periode evaluasi, kartu
 * memicu pembacaan `listPeriods` + `myEventTasks` agar kategori otomatis aktif.
 */
export function EventEvaluationCard({
	eventId,
	enabled,
}: EventEvaluationCardProps) {
	const taskQuery = useQuery({
		...trpc.penilaian.eventEvaluationTask.queryOptions({ eventId }),
		enabled: enabled && Boolean(eventId),
		retry: false,
	});

	const needsAutoSync =
		enabled &&
		Boolean(eventId) &&
		taskQuery.isSuccess &&
		!taskQuery.data.isEvaluatable;

	const periodsQuery = useQuery({
		...trpc.penilaian.listPeriods.queryOptions(),
		enabled: needsAutoSync,
		retry: false,
	});

	const activePeriodId =
		(periodsQuery.data ?? []).find((period) => period.isActive)?.id ??
		periodsQuery.data?.[0]?.id ??
		"";

	const myTasksQuery = useQuery({
		...trpc.penilaian.myEventTasks.queryOptions({
			evaluationPeriodId: activePeriodId,
		}),
		enabled: needsAutoSync && Boolean(activePeriodId),
		retry: false,
	});

	const directTask = taskQuery.data?.isEvaluatable ? taskQuery.data : null;
	const syncedTask =
		!directTask && myTasksQuery.data
			? (myTasksQuery.data.find((item) => item.eventId === eventId) ?? null)
			: null;

	const task = directTask ?? syncedTask;
	if (!task?.eventEnded || task.targets.length === 0) return null;

	const total = task.targets.length;
	const done = task.targets.filter((target) =>
		Boolean(target.submission),
	).length;
	const pending = total - done;
	const href =
		`/penilaian?tab=tugas&eventId=${encodeURIComponent(eventId)}` as Route;

	return (
		<Card
			as="section"
			aria-label="Penilaian rekan kegiatan"
			data-testid="event-evaluation-entry-card"
		>
			<CardHeader
				eyebrow="PENILAIAN REKAN"
				title={
					pending > 0
						? `Nilai ${pending} rekan kegiatan`
						: "Semua rekan sudah dinilai"
				}
				action={
					<Badge tone={pending > 0 ? "warning" : "success"}>
						{pending > 0 ? (
							<span className="rs-tabular">{pending} belum</span>
						) : (
							<>
								<CheckCircle size={14} aria-hidden="true" />
								Selesai
							</>
						)}
					</Badge>
				}
			>
				<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
					{task.evaluatorRoleLabel} · {done}/{total} rekan selesai dinilai.
				</p>
			</CardHeader>
			<CardBody className="flex flex-wrap items-center justify-between gap-3 pt-0">
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					{pending > 0
						? "Kegiatan telah selesai. Berikan penilaian untuk rekan panitia atau peserta."
						: "Terima kasih, seluruh penilaian rekan untuk kegiatan ini sudah dikirim."}
				</p>
				<Link href={href} data-testid="event-detail-rate-peers-link">
					<Button
						type="button"
						variant={pending > 0 ? "primary" : "secondary"}
						leadingIcon={<Star size={18} />}
					>
						Nilai rekan
					</Button>
				</Link>
			</CardBody>
		</Card>
	);
}
