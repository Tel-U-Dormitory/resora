"use client";

import { X } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { cn } from "@resora/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { useRouter } from "@/lib/navigasi";
import { tandaiSorotanTampil } from "@/lib/notifikasi";
import { useTandaBaca } from "@/lib/tanda-baca";
import type { Keluaran } from "@/lib/tipe-api";
import { trpc } from "@/utils/trpc";

type Kabar = Keluaran["dashboard"]["highlights"][number];

/** Kartu pengisi; tidak bisa ditutup. */
export interface KartuTetap {
	id: string;
	nada: Kabar["nada"];
	angka?: number;
	gambar?: string;
	judul: string;
	isi?: string;
	aksi: string;
	href: string;
	bobot?: undefined;
}

const NADA = {
	dark: "bg-[var(--rs-spot-dark-bg)] text-[var(--rs-spot-dark-ink)]",
	gold: "bg-[var(--rs-spot-gold-bg)] text-[var(--rs-ink)]",
	mint: "bg-[var(--rs-glass-card-bg)] text-[var(--rs-ink)]",
};

const baca = (kunci: string): string[] => {
	try {
		return JSON.parse(localStorage.getItem(kunci) ?? "[]");
	} catch {
		return [];
	}
};

/** Tiga kabar terpenting dari server. Yang sudah dibuka atau ditutup tidak kembali; sisanya diisi kartu tetap. */
export function Sorotan({
	userId,
	tetap,
	className,
	kepala,
}: {
	userId?: string;
	tetap: readonly KartuTetap[];
	className?: string;
	kepala: React.ReactNode;
}) {
	const router = useRouter();
	const kunci = `resora-sorotan:${userId}`;
	const query = useQuery({
		...trpc.dashboard.highlights.queryOptions(),
		retry: false,
	});
	const tanda = useTandaBaca(userId);
	const [selesai, setSelesai] = React.useState(() => baca(kunci));
	const tandai = (id: string) => {
		// Cukup ingat seratus terakhir.
		const baru = [...selesai.filter((x) => x !== id), id].slice(-100);
		localStorage.setItem(kunci, JSON.stringify(baru));
		setSelesai(baru);
	};
	const penting = (query.data ?? []).filter(
		(s) => !selesai.includes(s.id) && !(s.kabar && tanda.dibaca.has(s.kabar)),
	);
	const kartu: (Kabar | KartuTetap)[] = [...penting, ...tetap].slice(0, 3);
	const tampil = kartu.flatMap((s) => (s.bobot ? s.id : [])).join("\n");
	React.useEffect(() => {
		if (userId && tampil) tandaiSorotanTampil(userId, tampil.split("\n"));
	}, [userId, tampil]);
	if (query.isLoading || !kartu.length) return null;
	return (
		<section aria-label="Sorotan" data-testid="sorotan" className={className}>
			{kepala}
			<ul
				className={cn(
					"grid grid-cols-1 gap-3",
					kartu.length > 1 && "@min-[720px]:grid-cols-2",
					kartu.length > 2 && "@min-[1100px]:grid-cols-3",
				)}
			>
				{kartu.map((s) => (
					<li
						key={s.id}
						data-testid={`sorotan-${s.id.split(":")[0]}`}
						data-jenis={s.id.split(":")[0]}
						data-nada={s.nada}
						className={cn(
							"k-sorotan-kartu relative flex min-w-0 flex-col gap-3.5 rounded-rs-lg p-4 shadow-[var(--rs-shadow-1)] backdrop-blur-md",
							NADA[s.nada],
						)}
					>
						{s.bobot && (
							<button
								type="button"
								className="k-sorotan-tutup"
								aria-label={`Tutup ${s.judul}`}
								onClick={() => tandai(s.id)}
							>
								<X size={16} weight="bold" />
							</button>
						)}
						<div
							className={cn(
								"flex gap-3.5",
								s.isi ? "items-start" : "items-center",
							)}
						>
							{"angka" in s ? (
								<span className="rs-text-card-title rs-tabular grid size-14 shrink-0 place-items-center rounded-rs-full border-4 border-[var(--rs-spot-gold-edge)] bg-[var(--rs-spot-gold-cta-bg)] text-[var(--rs-spot-gold-cta-fg)]">
									{s.angka}
								</span>
							) : (
								<span
									className={cn(
										"grid h-14 w-16 shrink-0 place-items-center rounded-rs-md",
										s.nada === "dark"
											? "bg-[var(--rs-spot-dark-art-bg)]"
											: "bg-[var(--rs-surface)]",
									)}
								>
									<img
										src={s.gambar}
										alt=""
										aria-hidden="true"
										className="h-11 w-13 object-contain"
									/>
								</span>
							)}
							<div className="min-w-0">
								<p className="rs-text-title">{s.judul}</p>
								{s.isi && (
									<p
										className={cn(
											"rs-text-support mt-0.5 line-clamp-2",
											s.nada === "dark"
												? "text-[var(--rs-spot-dark-muted)]"
												: "text-[var(--rs-ink-muted)]",
										)}
									>
										{s.isi}
									</p>
								)}
							</div>
						</div>
						<Button
							variant="secondary"
							block
							className="mt-auto"
							onClick={() => {
								if (s.bobot) tandai(s.id);
								router.push(s.href);
							}}
						>
							{s.aksi}
						</Button>
					</li>
				))}
			</ul>
		</section>
	);
}
