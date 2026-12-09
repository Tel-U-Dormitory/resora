"use client";

import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@resora/ui/components/dialog";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, Building2, History, UsersRound, X } from "lucide-react";
import { useRef, useState } from "react";
import {
	DetailList,
	ListGroup,
	ListMessage,
	ListRow,
	Segmented,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	dtErrorMessage,
	dtStatusLabel,
	dtStatusTone,
	formatDtAuditAction,
	formatDtDateTime,
	formatDtPeriodRange,
} from "./dt-ui";

export function DtMemberDetailDialog({
	membershipId,
	onClose,
}: {
	membershipId: string;
	onClose: () => void;
}) {
	const titleRef = useRef<HTMLHeadingElement>(null);
	const [tab, setTab] = useState<
		"committees" | "assignments" | "periods" | "audits"
	>("committees");
	const detail = useQuery({
		...trpc.dt.detail.queryOptions({ membershipId }),
		meta: { errorHandledLocally: true },
	});

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent
				className="resora-admin-dialog flex max-h-[88dvh] max-w-3xl flex-col overflow-hidden p-0"
				initialFocus={titleRef}
			>
				<div className="flex shrink-0 items-start justify-between gap-3 border-border border-b px-5 py-4">
					<div className="min-w-0 space-y-1">
						<DialogTitle
							ref={titleRef}
							tabIndex={-1}
							className="text-title outline-none"
						>
							{detail.data?.membership.name ?? "Detail anggota Dorm Team"}
						</DialogTitle>
						<DialogDescription className="font-normal text-caption text-muted-foreground">
							{detail.data
								? `NIM ${detail.data.membership.nim} · ${detail.data.membership.email}`
								: "Memuat riwayat periode, penugasan, dan partisipasi…"}
						</DialogDescription>
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						data-resora-icon-action=""
						aria-label="Tutup detail"
						onClick={onClose}
						className="shrink-0 rounded-lg text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
					>
						<X size={16} aria-hidden="true" />
					</Button>
				</div>

				<div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
					{detail.isPending ? (
						<p role="status" className="text-body text-muted-foreground">
							Memuat detail Dorm Team…
						</p>
					) : detail.isError || !detail.data ? (
						<div role="alert" className="space-y-3">
							<p className="text-body text-danger">
								{dtErrorMessage(detail.error)}
							</p>
							<Button variant="outline" onClick={() => void detail.refetch()}>
								Coba kembali
							</Button>
						</div>
					) : (
						<div className="grid gap-5">
							<section aria-label="Keanggotaan" className="grid gap-3">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<p className="min-w-0 text-foreground text-subtitle">
										{detail.data.membership.periodName}
									</p>
									<StatusDot
										tone={dtStatusTone(detail.data.membership.effectiveStatus)}
									>
										{dtStatusLabel(detail.data.membership.effectiveStatus)}
									</StatusDot>
								</div>
								<DetailList
									items={[
										{
											label: "Masa berlaku",
											value: formatDtPeriodRange(
												detail.data.membership.startsOn,
												detail.data.membership.endsOn,
											),
										},
										{
											label: "Gedung tugas",
											value:
												detail.data.membership.buildingName ??
												"Belum ditentukan",
										},
										{
											label: "Program kerja",
											value:
												detail.data.membership.workProgram ??
												"Belum ditentukan",
										},
										...(detail.data.membership.registrationNotes
											? [
													{
														label: "Catatan pendaftaran",
														value: detail.data.membership.registrationNotes,
													},
												]
											: []),
									]}
								/>
							</section>

							<dl
								aria-label="Rekap kehadiran"
								className="grid grid-cols-4 divide-x divide-border rounded-2xl bg-surface-subtle py-3"
							>
								{[
									{
										label: "Diundang",
										value: detail.data.attendanceSummary.invited,
										tone: "text-foreground",
									},
									{
										label: "Hadir",
										value: detail.data.attendanceSummary.present,
										tone: "text-success",
									},
									{
										label: "Pending",
										value: detail.data.attendanceSummary.pending,
										tone: "text-warning",
									},
									{
										label: "Absen",
										value: detail.data.attendanceSummary.absent,
										tone: "text-danger",
									},
								].map((stat) => (
									<div key={stat.label} className="min-w-0 px-1 text-center">
										<dt className="truncate text-caption text-muted-foreground">
											{stat.label}
										</dt>
										<dd className={`text-title tabular-nums ${stat.tone}`}>
											{stat.value}
										</dd>
									</div>
								))}
							</dl>

							<section aria-label="Riwayat anggota" className="grid gap-3">
								<Segmented
									label="Riwayat anggota"
									value={tab}
									onChange={setTab}
									options={[
										{
											value: "committees",
											label: `Panitia (${detail.data.committees.length})`,
										},
										{
											value: "assignments",
											label: `Penugasan (${detail.data.assignmentHistory.length})`,
										},
										{
											value: "periods",
											label: `Periode (${detail.data.periodHistory.length})`,
										},
										{
											value: "audits",
											label: `Audit (${detail.data.audits.length})`,
										},
									]}
								/>
								{tab === "committees" &&
									(detail.data.committees.length === 0 ? (
										<ListMessage
											icon={<UsersRound />}
											title="Belum tergabung kepanitiaan"
										/>
									) : (
										<ListGroup label="Kepanitiaan diikuti">
											{detail.data.committees.map((c) => (
												<ListRow
													key={`${c.committeeId}-${c.divisionName}`}
													leading={<UsersRound />}
													tone="accent"
													title={c.committeeName}
													supporting={`${c.divisionName} · ${c.positionCode}`}
												/>
											))}
										</ListGroup>
									))}
								{tab === "assignments" &&
									(detail.data.assignmentHistory.length === 0 ? (
										<ListMessage
											icon={<Building2 />}
											title="Belum ada riwayat penugasan"
										/>
									) : (
										<ListGroup label="Riwayat penugasan">
											{detail.data.assignmentHistory.map((item) => (
												<ListRow
													key={item.id}
													leading={<Building2 />}
													tone="info"
													title={`${item.buildingName ?? "Tanpa gedung"}${item.workProgram ? ` · ${item.workProgram}` : ""}`}
													supporting={`${formatDtDateTime(item.effectiveFrom)} s/d ${item.effectiveTo ? formatDtDateTime(item.effectiveTo) : "berjalan"} · ${item.reason}`}
												/>
											))}
										</ListGroup>
									))}
								{tab === "periods" && (
									<ListGroup label="Riwayat periode akun">
										{detail.data.periodHistory.map((p) => (
											<ListRow
												key={p.id}
												leading={<BadgeCheck />}
												tone="primary"
												title={p.periodName}
												supporting={formatDtPeriodRange(p.startsOn, p.endsOn)}
												trailing={
													<StatusDot tone={dtStatusTone(p.effectiveStatus)}>
														{dtStatusLabel(p.effectiveStatus)}
													</StatusDot>
												}
											/>
										))}
									</ListGroup>
								)}
								{tab === "audits" && (
									<ListGroup label="Jejak audit">
										{detail.data.audits.map((audit) => (
											<ListRow
												key={audit.id}
												leading={<History />}
												tone="neutral"
												overline={formatDtDateTime(audit.createdAt)}
												title={formatDtAuditAction(audit.action)}
												supporting={`Oleh ${audit.actorName} — ${audit.reason}`}
											/>
										))}
									</ListGroup>
								)}
							</section>
						</div>
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
}
