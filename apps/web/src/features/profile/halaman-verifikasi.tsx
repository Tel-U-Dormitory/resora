"use client";

import { ArrowLeft, SealCheck, XCircle } from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import * as React from "react";
import { DaftarData, JudulNama, masa } from "@/components/pola/data-profil";
import { useAccess } from "@/components/providers";
import { perute } from "@/lib/navigasi";
import { namaDepartemen } from "@/lib/organisasi";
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
				{o ? (
					<article
						className="k-kartu-id"
						data-aktif={o.isActive}
						data-testid="hasil-verifikasi"
					>
						<header className="k-kartu-id-atas">
							<img
								src="/assets/Logo-Teldorm.webp"
								alt=""
								className="k-kartu-id-logo"
							/>
							<div>
								<p className="rs-text-title">Identitas RESORA</p>
								<p className="rs-text-meta">Tel-U Dormitory</p>
							</div>
							<img
								src={`/assets/galih-${o.isActive ? "setuju" : "stop"}.webp`}
								alt=""
								className="k-kartu-id-galih"
							/>
						</header>
						<div className="k-kartu-id-badan">
							<Avatar name={o.name} foto={o.foto} className="k-kartu-id-foto" />
							<div className="k-cap" data-aktif={o.isActive}>
								{React.createElement(o.isActive ? SealCheck : XCircle, {
									size: 22,
									weight: "fill",
									"aria-hidden": "true",
								})}
								{o.isActive ? "Anggota aktif" : "Tidak aktif"}
							</div>
							<div className="min-w-0 text-[var(--rs-ink)]">
								<JudulNama nama={o.name} />
								<p className="rs-text-body text-[var(--rs-ink-muted)]">
									{o.role}
								</p>
							</div>
							<DaftarData
								className="k-kartu-id-data"
								data={[
									{
										label: "Departemen",
										nilai: namaDepartemen(o.department),
										ikon: "dt",
									},
									{ label: "Jabatan", nilai: o.position, ikon: "medal" },
									{ label: "Gedung", nilai: o.building, ikon: "dorm" },
									{
										label: "Masa jabatan",
										nilai: o.period?.name,
										catatan: masa(o.period),
										ikon: "calendar",
									},
								]}
							/>
							<p className="k-kartu-id-kaki rs-text-meta">
								{`Diperiksa ${waktu}`}
							</p>
						</div>
					</article>
				) : query.isError ? (
					<ErrorState
						title="Identitas belum bisa diperiksa"
						onRetry={() => query.refetch()}
					/>
				) : query.isLoading ? (
					<Card>
						<SkeletonRow />
						<SkeletonRow />
					</Card>
				) : (
					<EmptyState
						art="/assets/galih-kikuk.webp"
						title="QR-nya nggak dikenali"
						description="Minta pemiliknya membuka Kartu identitas di Profil."
					/>
				)}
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
