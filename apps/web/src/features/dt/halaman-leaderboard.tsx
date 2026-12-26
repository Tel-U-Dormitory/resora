"use client";

import { Crown } from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { Badge } from "@resora/ui/components/badge";
import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { SelectField } from "@resora/ui/components/field";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { ListRow } from "@resora/ui/components/list-row";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@resora/ui/components/table";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import * as React from "react";
import { PILIHAN_GEDUNG } from "@/components/pola/lapor";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { DAFTAR_ASAS, namaTriwulan } from "@/features/dt/skor";
import { hasPermission } from "@/lib/rbac";
import type { Keluaran } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

const ART = "/assets/tile-rekap.svg";

type Baris = Keluaran["dt"]["leaderboard"]["anggota"][number];

/** Penandanya di depan supaya tidak ikut terpotong saat namanya panjang. */
const Nama = ({ baris }: { baris: Baris }) => (
	<>
		{baris.saya && (
			<>
				<Badge tone="info" showDot={false}>
					Kamu
				</Badge>{" "}
			</>
		)}
		{baris.nama}
	</>
);

/** Juara 1 di tengah. Tingginya mengikuti peringkat, jadi poin yang sama berdiri sama tinggi. */
function Panggung({ anggota }: { anggota: readonly Baris[] }) {
	const juara = anggota.filter((b) => b.peringkat && b.peringkat <= 3);
	// Lebih dari tiga berarti ada poin yang sama; memilih tiga di antaranya tidak adil.
	if (!juara.length || juara.length > 3) return null;
	return (
		<ol className="k-panggung" aria-label="Tiga peringkat teratas">
			{juara.map((b, i) => (
				<li key={`${i}-${b.nama}`} data-juara={b.peringkat}>
					{b.peringkat === 1 && (
						<Crown
							size={28}
							weight="fill"
							className="k-panggung-mahkota"
							aria-hidden="true"
						/>
					)}
					<Avatar name={b.nama} className="k-panggung-foto" />
					<span className="k-podium-nama">{b.nama}</span>
					{b.saya && (
						<Badge tone="info" showDot={false}>
							Kamu
						</Badge>
					)}
					<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
						{b.total} poin
					</span>
					<span className="k-panggung-balok">
						<span className="sr-only">Peringkat </span>
						{b.peringkat}
					</span>
				</li>
			))}
		</ol>
	);
}

function Papan({ anggota }: { anggota: readonly Baris[] }) {
	// Nama bisa kembar, dan server sengaja tidak mengirim id anggota.
	const baris = anggota.map((b, i) => ({ ...b, kunci: `${i}-${b.nama}` }));
	return (
		<>
			<div className="k-tabel-lapang">
				<Table caption="Peringkat Dorm Team">
					<TableHeader>
						<TableRow>
							<TableHead className="text-right">Peringkat</TableHead>
							<TableHead>Nama</TableHead>
							<TableHead>Gedung</TableHead>
							{DAFTAR_ASAS.map(([asas, label]) => (
								<TableHead key={asas} className="text-right">
									{label}
								</TableHead>
							))}
							<TableHead className="text-right">Total</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{baris.map((b) => (
							<TableRow key={b.kunci}>
								<TableCell numeric>{b.peringkat ?? "—"}</TableCell>
								<TableCell>
									<Nama baris={b} />
								</TableCell>
								<TableCell>{b.gedungNama}</TableCell>
								{DAFTAR_ASAS.map(([asas]) => (
									<TableCell key={asas} numeric>
										{b.asas[asas]}
									</TableCell>
								))}
								<TableCell numeric>{b.total}</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<Card padding="none" className="k-tabel-sempit">
				{baris.map((b) => (
					<ListRow
						key={b.kunci}
						leading={
							<span className="rs-text-title rs-tabular">
								{b.peringkat ?? "—"}
							</span>
						}
						title={<Nama baris={b} />}
						meta={[
							b.gedungNama,
							...DAFTAR_ASAS.map(
								([asas, label]) => `${label}\u00a0${b.asas[asas]}`,
							),
						].join(" · ")}
						trailing={
							<span className="rs-text-item rs-tabular">{b.total} poin</span>
						}
					/>
				))}
			</Card>
		</>
	);
}

/** Peringkat semua DT; terbuka untuk semua SR dan DT. */
export function HalamanLeaderboard() {
	const { access } = useAccess();
	/** Kosong berarti triwulan yang sedang berjalan. */
	const [triwulan, setTriwulan] = React.useState("");
	const [gedung, setGedung] = React.useState("");
	const query = useQuery({
		...trpc.dt.leaderboard.queryOptions({
			triwulan:
				triwulan === "SEMUA"
					? "SEMUA"
					: triwulan
						? Number(triwulan)
						: undefined,
			gedung: gedung || undefined,
		}),
		enabled: hasPermission(access, "dt.leaderboard"),
		placeholderData: keepPreviousData,
		retry: false,
	});
	const anggota = query.data?.anggota ?? [];
	const saya = anggota.find((b) => b.saya);
	return (
		<RouteGuard title="Leaderboard Dorm Team">
			<div
				className="@container flex flex-col gap-4"
				data-testid="screen-DT-03"
			>
				<HeroPanel
					art={ART}
					note={
						query.data?.triwulan ? namaTriwulan(query.data.triwulan) : undefined
					}
					title="Leaderboard Dorm Team"
					stats={
						saya && [
							{ label: "Peringkat kamu", value: saya.peringkat ?? "—" },
							{ label: "Poin kamu", value: saya.total },
						]
					}
				/>
				<div className="k-daftar">
					<div
						className="grid grid-cols-2 gap-3 md:max-w-xl"
						data-testid="leaderboard-filter"
					>
						<SelectField
							id="leaderboard-triwulan"
							label="Triwulan"
							value={triwulan}
							onChange={(e) => setTriwulan(e.target.value)}
							options={[
								{ value: "", label: "Saat ini" },
								...["1", "2", "3", "4"].map((nomor) => ({
									value: nomor,
									label: `Triwulan ${nomor}`,
								})),
								{ value: "SEMUA", label: "Semua" },
							]}
						/>
						<SelectField
							id="leaderboard-gedung"
							label="Gedung"
							value={gedung}
							onChange={(e) => setGedung(e.target.value)}
							options={[{ value: "", label: "Semua" }, ...PILIHAN_GEDUNG]}
						/>
					</div>
					{query.isError ? (
						<ErrorState
							onRetry={() => query.refetch()}
							retrying={query.isFetching}
						/>
					) : !query.data ? (
						<Card padding="none" role="status" aria-label="Memuat leaderboard">
							<SkeletonRow />
							<SkeletonRow />
							<SkeletonRow />
						</Card>
					) : anggota.length ? (
						<>
							<Panggung anggota={anggota} />
							<Papan anggota={anggota} />
						</>
					) : (
						<EmptyState
							art={ART}
							title="Belum ada peringkat"
							description={
								query.data.triwulan
									? "Belum ada Dorm Team yang bertugas di pilihan ini."
									: "Belum ada masa jabatan SR yang aktif, jadi triwulannya belum bisa dihitung."
							}
						/>
					)}
				</div>
			</div>
		</RouteGuard>
	);
}
