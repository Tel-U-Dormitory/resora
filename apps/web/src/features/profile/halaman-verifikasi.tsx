"use client";

import {
	ArrowLeft,
	Buildings,
	CalendarBlank,
	CheckCircle,
	Medal,
	UsersThree,
	XCircle,
} from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import * as React from "react";
import { DaftarData, masa } from "@/components/pola/data-profil";
import { useAccess } from "@/components/providers";
import { perute } from "@/lib/navigasi";
import { trpc } from "@/utils/trpc";

export function HalamanVerifikasi() {
	const { kode } = useParams<{ kode: string }>();
	const { access } = useAccess();
	const query = useQuery({
		...trpc.identity.verifyCard.queryOptions({ kode }),
		staleTime: 0,
	});
	const [waktu] = React.useState(() =>
		new Date().toLocaleString("id-ID", {
			day: "numeric",
			month: "long",
			year: "numeric",
			hour: "2-digit",
			minute: "2-digit",
		}),
	);
	const o = query.data;
	return (
		<main className="k-verifikasi rs-ambient-shell">
			<div className="flex w-full max-w-md flex-col gap-4">
				<div className="flex min-h-11 items-center justify-center gap-2.5">
					<img
						src="/assets/Logo-Teldorm.webp"
						alt=""
						className="size-9 object-contain"
					/>
					<span className="rs-text-section text-[var(--rs-ink)]">
						Identitas RESORA
					</span>
				</div>
				<Card>
					{query.isError ? (
						<ErrorState
							title="Identitas belum bisa diperiksa"
							onRetry={() => query.refetch()}
						/>
					) : query.isLoading ? (
						<>
							<SkeletonRow />
							<SkeletonRow />
						</>
					) : !o ? (
						<EmptyState
							art="/assets/tile-qr.svg"
							title="QR-nya nggak dikenali"
							description="Minta pemiliknya membuka QR identitas terbaru dari Profil."
						/>
					) : (
						<div className="flex flex-col gap-4" data-testid="hasil-verifikasi">
							<div className="k-cap" data-aktif={o.isActive}>
								{React.createElement(o.isActive ? CheckCircle : XCircle, {
									size: 22,
									weight: "fill",
									"aria-hidden": "true",
								})}
								{o.isActive ? "Anggota aktif" : "Tidak aktif"}
							</div>
							<div className="flex items-center gap-3.5">
								<Avatar name={o.name} foto={o.foto} className="size-14" />
								<div className="min-w-0">
									<h1 className="rs-text-section text-[var(--rs-ink)]">
										{o.name}
									</h1>
									<p className="rs-text-support text-[var(--rs-ink-muted)]">
										{o.role}
									</p>
								</div>
							</div>
							<DaftarData
								data={[
									{
										label: "Departemen",
										nilai: o.department,
										Ikon: UsersThree,
									},
									{ label: "Jabatan", nilai: o.position, Ikon: Medal },
									{ label: "Gedung", nilai: o.building, Ikon: Buildings },
									{
										label: "Masa jabatan",
										nilai: o.period?.name,
										catatan: masa(o.period),
										Ikon: CalendarBlank,
									},
								]}
							/>
							<p className="rs-text-meta text-[var(--rs-ink-muted)]">
								{`Diperiksa ${waktu}`}
							</p>
						</div>
					)}
				</Card>
				{access.authenticated && (
					<Button
						variant="secondary"
						block
						leadingIcon={<ArrowLeft size={18} weight="bold" />}
						onClick={() => perute.kembaliKe("/saya")}
					>
						Kembali ke Profil
					</Button>
				)}
			</div>
		</main>
	);
}
