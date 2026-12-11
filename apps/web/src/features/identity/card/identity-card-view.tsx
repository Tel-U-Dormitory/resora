"use client";

import { useQuery } from "@tanstack/react-query";
import {
	BadgeCheck,
	Building2,
	CalendarRange,
	ClipboardList,
	ShieldAlert,
	UserRoundX,
} from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import { trpc } from "@/utils/trpc";

function Row({
	icon,
	label,
	value,
}: {
	icon: ReactNode;
	label: string;
	value: string;
}) {
	return (
		<div className="flex items-start gap-3 py-3">
			<span
				className="mt-0.5 text-text-secondary [&_svg]:size-5"
				aria-hidden="true"
			>
				{icon}
			</span>
			<div className="min-w-0">
				<dt className="text-caption text-text-secondary">{label}</dt>
				<dd className="break-words font-medium text-body">{value}</dd>
			</div>
		</div>
	);
}

/** Halaman publik hasil scan QR identitas SR/DT. */
export default function IdentityCardView({ token }: { token: string }) {
	const card = useQuery({
		...trpc.identity.publicIdentityCard.queryOptions({ token }),
		retry: false,
		staleTime: 0,
		meta: { errorHandledLocally: true },
	});
	const checkedAt = new Intl.DateTimeFormat("id-ID", {
		dateStyle: "long",
		timeStyle: "short",
		timeZone: "Asia/Jakarta",
	}).format(card.dataUpdatedAt ? new Date(card.dataUpdatedAt) : new Date());

	let body: ReactNode;
	if (card.isPending) {
		body = (
			<div role="status" className="space-y-3">
				<div className="h-7 w-2/3 animate-pulse rounded bg-muted" />
				<div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
				<span className="sr-only">Memeriksa identitas…</span>
			</div>
		);
	} else if (card.error) {
		const invalid = card.error.message === "IDENTITY_CARD_INVALID";
		body = (
			<div className="flex flex-col items-center gap-3 py-4 text-center">
				<span className="inline-flex size-12 items-center justify-center rounded-full bg-[var(--danger-tint)] text-destructive">
					<ShieldAlert aria-hidden="true" />
				</span>
				<h1 className="text-title">
					{invalid ? "QR tidak valid" : "Identitas belum dapat diperiksa"}
				</h1>
				<p className="text-body text-text-secondary">
					{invalid
						? "QR ini tidak dikenali sebagai identitas Senior Resident atau Dorm Team RESORA."
						: "Periksa koneksi lalu muat ulang halaman ini."}
				</p>
			</div>
		);
	} else {
		const data = card.data;
		const active = data.status === "ACTIVE";
		body = (
			<div className="space-y-4">
				<div className="flex flex-col items-center gap-2 text-center">
					<span
						className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold text-caption ${
							active
								? "bg-[var(--success-tint)] text-success"
								: "bg-[var(--danger-tint)] text-destructive"
						}`}
					>
						{active ? (
							<BadgeCheck className="size-4" aria-hidden="true" />
						) : (
							<UserRoundX className="size-4" aria-hidden="true" />
						)}
						{active ? "Aktif" : "Tidak aktif"}
					</span>
					<h1 className="break-words text-headline">{data.name}</h1>
					<p className="text-body text-text-secondary">{data.role}</p>
				</div>
				{active ? (
					<dl className="divide-y divide-border border-border border-t">
						{data.position && (
							<Row
								icon={<BadgeCheck />}
								label="Jabatan"
								value={data.position}
							/>
						)}
						<Row
							icon={<Building2 />}
							label="Gedung penugasan"
							value={data.building ?? "Belum ditentukan"}
						/>
						{data.period && (
							<Row
								icon={<CalendarRange />}
								label="Periode"
								value={data.period}
							/>
						)}
						{data.workProgram && (
							<Row
								icon={<ClipboardList />}
								label="Program kerja"
								value={data.workProgram}
							/>
						)}
					</dl>
				) : (
					<p className="text-center text-body text-text-secondary">
						Pemilik QR ini tidak sedang bertugas sebagai {data.role} pada
						periode berjalan.
					</p>
				)}
			</div>
		);
	}

	return (
		<div className="resora-workspace min-h-dvh bg-[var(--canvas)] text-foreground">
			<main className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-6 sm:py-10">
				<header className="flex items-center gap-2.5">
					<Image
						src="/Logo-Teldorm.png"
						alt="Logo Tel-U Dormitory"
						width={937}
						height={1024}
						priority
						className="h-9 w-auto object-contain"
					/>
					<div>
						<p className="text-foreground text-subtitle">
							RESORA<span className="text-primary">.</span>
						</p>
						<p className="font-normal text-caption text-text-secondary">
							Verifikasi Identitas
						</p>
					</div>
				</header>
				<section
					aria-live="polite"
					className="rounded-2xl bg-surface p-5 shadow-[var(--elevation-card)]"
				>
					{body}
				</section>
				{!card.isPending && !card.error && (
					<p className="text-center text-caption text-text-secondary">
						Status diperiksa langsung dari sistem pada {checkedAt} WIB.
					</p>
				)}
			</main>
		</div>
	);
}
