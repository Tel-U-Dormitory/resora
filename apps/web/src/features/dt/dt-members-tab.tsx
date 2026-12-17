"use client";

import type { AppRouter } from "@resora/api/routers/index";
import type { UseQueryResult } from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import { ChevronLeft, ChevronRight, Eye } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import { StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import type { DtMemberItem } from "./dt-dialogs";
import { memberInitials } from "./dt-member-initials";
import { dtErrorMessage, dtStatusLabel, dtStatusTone } from "./dt-ui";

type DtList = inferRouterOutputs<AppRouter>["dt"]["list"];

export function DtMembersTab({
	listQuery,
	hasFilters,
	page,
	totalPages,
	onPageChange,
	onResetFilters,
	onRegister,
	onOpenDetail,
	renderMemberMenu,
}: {
	listQuery: UseQueryResult<DtList, unknown>;
	hasFilters: boolean;
	page: number;
	totalPages: number;
	onPageChange: (page: number) => void;
	onResetFilters: () => void;
	onRegister: () => void;
	onOpenDetail: (membershipId: string) => void;
	renderMemberMenu: (member: DtMemberItem) => ReactNode;
}) {
	return (
		<div className="n-panel">
			{listQuery.isPending ? (
				<p role="status" className="text-body text-muted-foreground">
					Memuat daftar Dorm Team…
				</p>
			) : listQuery.isError ? (
				<div role="alert" className="space-y-3">
					<p className="text-body text-danger">
						{dtErrorMessage(listQuery.error)}
					</p>
					<Button variant="outline" onClick={() => void listQuery.refetch()}>
						Coba kembali
					</Button>
				</div>
			) : !listQuery.data?.items.length ? (
				<EmptyState
					variant="folder"
					title="Belum ada anggota Dorm Team"
					description={
						hasFilters
							? "Tidak ada anggota DT yang sesuai dengan filter pencarian."
							: "Daftarkan mahasiswa sebagai calon DT untuk memulai pengelolaan."
					}
					action={
						hasFilters ? (
							<Button variant="outline" onClick={onResetFilters}>
								Reset filter
							</Button>
						) : (
							<Button onClick={() => onRegister()}>+ Daftarkan calon DT</Button>
						)
					}
				/>
			) : (
				<>
					<ul
						aria-label="Daftar anggota Dorm Team"
						className="n-list md:hidden"
					>
						{listQuery.data.items.map((member) => (
							<li key={member.id} className="n-row-item">
								<div className="flex items-center">
									<button
										type="button"
										className="n-row min-w-0 flex-1"
										data-interactive=""
										onClick={() => onOpenDetail(member.id)}
									>
										<span
											className="n-row-leading"
											data-tone={dtStatusTone(member.effectiveStatus)}
											aria-hidden="true"
										>
											<span className="text-subtitle">
												{memberInitials(member.name)}
											</span>
										</span>
										<span className="n-row-text">
											<span className="n-row-title">{member.name}</span>
											<span className="font-normal text-caption text-muted-foreground">
												<StatusDot tone={dtStatusTone(member.effectiveStatus)}>
													{dtStatusLabel(member.effectiveStatus)}
												</StatusDot>
											</span>
										</span>
									</button>
									<div className="shrink-0 pr-2">
										{renderMemberMenu(member)}
									</div>
								</div>
							</li>
						))}
					</ul>

					<div className="hidden overflow-x-auto md:block">
						<table className="w-full border-collapse text-left text-body">
							<thead>
								<tr className="border-border border-b font-normal text-caption text-muted-foreground">
									<th className="px-3 py-2.5 font-semibold">Anggota</th>
									<th className="px-3 py-2.5 font-semibold">Status</th>
									<th className="px-3 py-2.5 text-right font-semibold">Aksi</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{listQuery.data.items.map((member) => (
									<tr key={member.id} className="align-middle">
										<td className="px-3 py-3">
											<button
												type="button"
												className="focus-ring flex min-w-0 items-center gap-3 rounded-lg text-left"
												onClick={() => onOpenDetail(member.id)}
											>
												<span
													className="n-row-leading"
													data-tone={dtStatusTone(member.effectiveStatus)}
													aria-hidden="true"
												>
													<span className="text-subtitle">
														{memberInitials(member.name)}
													</span>
												</span>
												<span className="min-w-0 font-semibold text-foreground">
													{member.name}
												</span>
											</button>
										</td>
										<td className="px-3 py-3">
											<StatusDot tone={dtStatusTone(member.effectiveStatus)}>
												{dtStatusLabel(member.effectiveStatus)}
											</StatusDot>
										</td>
										<td className="px-3 py-3">
											<div className="flex items-center justify-end gap-1">
												<IconAction
													size="sm"
													label={`Lihat detail ${member.name}`}
													tooltip="Lihat detail"
													icon={<Eye size={16} aria-hidden="true" />}
													onClick={() => onOpenDetail(member.id)}
												/>
												{renderMemberMenu(member)}
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>

					<nav
						aria-label="Halaman daftar DT"
						className="flex items-center justify-between gap-3 border-border border-t pt-3"
					>
						<span className="font-normal text-caption text-muted-foreground tabular-nums">
							{listQuery.data.total} anggota · Halaman {page + 1} dari{" "}
							{totalPages}
						</span>
						<div className="flex items-center gap-1">
							<IconAction
								size="sm"
								label="Halaman sebelumnya"
								tooltip="Sebelumnya"
								disabled={page === 0 || listQuery.isFetching}
								icon={<ChevronLeft size={16} aria-hidden="true" />}
								onClick={() => onPageChange(page - 1)}
							/>
							<IconAction
								size="sm"
								label="Halaman berikutnya"
								tooltip="Berikutnya"
								disabled={
									(page + 1) * 20 >= listQuery.data.total ||
									listQuery.isFetching
								}
								icon={<ChevronRight size={16} aria-hidden="true" />}
								onClick={() => onPageChange(page + 1)}
							/>
						</div>
					</nav>
				</>
			)}
		</div>
	);
}
