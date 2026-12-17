"use client";

import { Badge } from "@resora/ui/components/badge";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { RouteGuard } from "@/components/route-guard";

const OVERVIEW_CARDS = [
	{
		id: "kegiatan",
		eyebrow: "KEGIATAN",
		wash: "amber" as const,
		title: "Ringkasan kehadiran agregat",
		description:
			"Data agregat kehadiran per periode tanpa menampilkan identitas individu.",
	},
	{
		id: "penilaian",
		eyebrow: "PENILAIAN",
		wash: "mint" as const,
		title: "Ringkasan penilaian FINAL",
		description:
			"Menampilkan agregat penilaian periode yang telah difinalisasi.",
	},
	{
		id: "asrama",
		eyebrow: "ASRAMA",
		wash: "blue" as const,
		title: "Inspeksi kamar dan berita acara",
		description:
			"Ringkasan kondisi asrama lintas gedung dalam tampilan baca-saja.",
	},
] as const;

export default function DitmawaPage() {
	return (
		<RouteGuard title="Ringkasan">
			<div className="flex flex-col gap-5" data-testid="ditmawa-overview">
				<div className="flex items-center justify-between gap-3">
					<h1 className="rs-text-display text-[var(--rs-ink)]">
						Ringkasan
						<span className="text-[var(--rs-accent)]" aria-hidden="true">
							.
						</span>
					</h1>
					<Badge tone="neutral">Baca-saja</Badge>
				</div>

				<div className="grid gap-4 md:grid-cols-3">
					{OVERVIEW_CARDS.map((card) => (
						<Card key={card.id} wash={card.wash}>
							<CardHeader eyebrow={card.eyebrow} title={card.title} />
							<CardBody>
								<p className="rs-text-callout text-[var(--rs-ink-muted)]">
									{card.description}
								</p>
							</CardBody>
						</Card>
					))}
				</div>
			</div>
		</RouteGuard>
	);
}
