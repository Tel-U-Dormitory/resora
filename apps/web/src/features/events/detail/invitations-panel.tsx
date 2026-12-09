"use client";
import { Input } from "@resora/ui/components/input";

import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";

import { committeePositionLabels } from "../../committee/public";

import type { EventDetailView } from "./detail-model";
export function InvitationsPanel({ view }: { view: EventDetailView }) {
	const {
		eventId,
		setInvitationToggle,
		invitationSearch,
		setInvitationSearch,
		setInvitationPage,
		preview,
		event,
		invited,
		invitationsOpen,
		visibleInvitations,
	} = view;
	return (
		<Card>
			<CardHeader
				title={event.status === "DRAFT" ? "Preview peserta" : "Daftar undangan"}
				description={
					event.status === "DRAFT"
						? "Peserta aktif terkini. Daftar final disimpan saat publikasi."
						: "Daftar ini menyimpan informasi peserta saat event dipublikasikan."
				}
				icon={<Users size={20} aria-hidden="true" />}
				className="flex-col sm:flex-row"
				action={
					<div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
						<span className="whitespace-nowrap rounded-full bg-muted px-3 py-1 text-subtitle">
							{invited?.length ?? 0} peserta
						</span>
						<Button
							variant="outline"
							size="sm"
							aria-expanded={invitationsOpen}
							aria-controls="event-invitations"
							onClick={() =>
								setInvitationToggle({
									eventId,
									status: event.status,
									open: !invitationsOpen,
								})
							}
						>
							{invitationsOpen ? "Sembunyikan" : "Lihat undangan"}
						</Button>
					</div>
				}
			/>
			<CardContent
				id="event-invitations"
				hidden={!invitationsOpen}
				className="space-y-3"
			>
				<div className="space-y-1.5">
					<label
						htmlFor="invitation-search"
						className="block text-caption text-muted-foreground"
					>
						Cari nama atau NIM
					</label>
					<div className="relative max-w-sm">
						<Search
							size={15}
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							id="invitation-search"
							type="search"
							placeholder="Cari peserta…"
							className="pl-9"
							value={invitationSearch}
							onChange={(e) => {
								setInvitationSearch(e.target.value);
								setInvitationPage(1);
							}}
						/>
					</div>
				</div>
				{event.status === "DRAFT" && preview.isPending && (
					<p role="status" className="text-body text-muted-foreground">
						Memuat preview peserta…
					</p>
				)}
				{event.status === "DRAFT" && preview.error && (
					<div className="space-y-3">
						<p role="alert" className="text-body text-destructive">
							Preview peserta gagal dimuat.
						</p>
						<Button
							variant="outline"
							disabled={preview.isFetching}
							loading={preview.isFetching}
							onClick={() => preview.refetch()}
						>
							{preview.isFetching ? "Memuat peserta…" : "Coba kembali"}
						</Button>
					</div>
				)}
				{event.status === "DRAFT" &&
					(preview.data?.invalidAssignmentCount ?? 0) > 0 && (
						<p role="alert" className="text-body text-warning">
							Akun dengan penempatan organisasi tidak valid dikecualikan.
							Hubungi pengelola akun.
						</p>
					)}
				{invited?.length === 0 && (
					<p className="py-4 text-center text-body text-muted-foreground">
						Belum ada peserta dalam daftar undangan.
					</p>
				)}
				{Boolean(invited?.length) && visibleInvitations.matching === 0 && (
					<p className="py-4 text-body text-muted-foreground">
						Tidak ada peserta yang sesuai dengan pencarian.
					</p>
				)}
				{Boolean(invited?.length) && (
					<ul
						aria-label="Peserta yang diundang"
						className="divide-y divide-border rounded-lg border border-border md:hidden"
					>
						{visibleInvitations.rows.map((sr) => (
							<li key={sr.userId} className="min-w-0 px-3 py-2.5 text-body">
								<p className="truncate font-medium">{sr.name}</p>
								<p className="font-normal text-caption text-muted-foreground">
									<span className="tabular-nums">{sr.nim}</span> ·{" "}
									{sr.departmentCode} / {sr.positionCode} · {sr.buildingName}
								</p>
								{event.organizationContext === "COMMITTEE" && (
									<p className="font-normal text-caption text-muted-foreground">
										{sr.committeeDivision
											? `${sr.committeeDivision} / ${committeePositionLabels[sr.committeePosition ?? ""] ?? sr.committeePosition}`
											: "Non-Panitia / Undangan"}
									</p>
								)}
							</li>
						))}
					</ul>
				)}
				{Boolean(invited?.length) && (
					<div className="hidden overflow-x-auto rounded-lg border border-border md:block">
						<table className="w-full text-left text-body">
							<caption className="sr-only">Peserta yang diundang</caption>
							<thead>
								<tr className="border-border border-b bg-muted/50">
									<th scope="col" className="p-3">
										Peserta
									</th>
									<th scope="col" className="p-3">
										Departemen / Jabatan
									</th>
									<th scope="col" className="p-3">
										Gedung
									</th>
								</tr>
							</thead>
							<tbody>
								{visibleInvitations.rows.map((sr) => (
									<tr
										key={sr.userId}
										className="border-border border-b last:border-0"
									>
										<td className="p-3">
											<p className="font-medium">{sr.name}</p>
											<p className="font-normal text-caption text-muted-foreground">
												{sr.nim}
											</p>
										</td>
										<td className="whitespace-nowrap p-3">
											{sr.departmentCode} / {sr.positionCode}
											{event.organizationContext === "COMMITTEE" && (
												<p className="font-normal text-caption text-muted-foreground">
													{sr.committeeDivision
														? `${sr.committeeDivision} / ${committeePositionLabels[sr.committeePosition ?? ""] ?? sr.committeePosition}`
														: "Non-Panitia / Undangan"}
												</p>
											)}
										</td>
										<td className="whitespace-nowrap p-3">{sr.buildingName}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
				<div className="flex flex-wrap items-center justify-between gap-3">
					<p className="font-normal text-caption text-muted-foreground tabular-nums">
						Halaman {visibleInvitations.page} dari {visibleInvitations.pages} ·{" "}
						{visibleInvitations.matching} peserta
					</p>
					<div className="flex items-center gap-1">
						<IconAction
							size="sm"
							label="Halaman sebelumnya"
							tooltip="Sebelumnya"
							disabled={visibleInvitations.page === 1}
							icon={<ChevronLeft size={16} aria-hidden="true" />}
							onClick={() => setInvitationPage(visibleInvitations.page - 1)}
						/>
						<IconAction
							size="sm"
							label="Halaman berikutnya"
							tooltip="Berikutnya"
							disabled={visibleInvitations.page === visibleInvitations.pages}
							icon={<ChevronRight size={16} aria-hidden="true" />}
							onClick={() => setInvitationPage(visibleInvitations.page + 1)}
						/>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
