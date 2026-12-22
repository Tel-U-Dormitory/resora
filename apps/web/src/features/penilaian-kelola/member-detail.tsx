"use client";

import { Badge } from "@resora/ui/components/badge";
import { Segmented } from "@resora/ui/components/segmented";
import * as React from "react";
import {
	EvaluatorDetails,
	type EvaluatorDetailsData,
} from "./evaluator-details";

export interface MemberDetailProps {
	member: {
		totalWeightedScore: number | null;
		knownWeightedPartial: number | null;
		completionPercentage: number;
		annualWeighted: number | null;
		monthlyWeighted: number | null;
		weeklyWeighted: number | null;
		departmentWeighted: number | null;
		gformWeighted: number | null;
		attendancePointsTotal: number;
		netAdjustmentPoints: number;
		externalScoreAverage: number | null;
		detailed: { evaluatorDetails?: EvaluatorDetailsData | null };
	};
	formatScore: (value: number | null | undefined) => string;
}

function ValueList({
	rows,
}: {
	rows: readonly (readonly [label: string, value: string])[];
}) {
	return (
		<dl className="flex flex-col divide-y divide-[var(--rs-line)]">
			{rows.map(([label, value]) => (
				<div
					key={label}
					className="flex min-h-11 items-center justify-between gap-3 py-2"
				>
					<dt className="rs-text-body text-[var(--rs-ink-muted)]">{label}</dt>
					<dd className="rs-text-item rs-tabular text-[var(--rs-ink)]">
						{value}
					</dd>
				</div>
			))}
		</dl>
	);
}

/**
 * Isi lembar detail satu SR. Angka dan komentar penilai dipisah tab agar
 * komentar (dan pencariannya) tidak tersembunyi di bawah daftar nilai.
 */
export function MemberDetail({ member, formatScore }: MemberDetailProps) {
	const [view, setView] = React.useState<"nilai" | "penilai">("nilai");
	// Privasi A-9/D07: evaluatorDetails HANYA dikirim backend untuk HCO/Superadmin pada SR lain.
	const evaluators = member.detailed.evaluatorDetails;
	const adjustment = member.netAdjustmentPoints;

	return (
		<div
			className="flex min-h-[60dvh] flex-col gap-5"
			data-testid="kelola-member-detail-sheet"
		>
			{evaluators && (
				<Segmented
					fullWidth
					ariaLabel="Bagian detail SR"
					value={view}
					onValueChange={(next) => setView(next)}
					options={[
						{ value: "nilai", label: "Nilai", testId: "kelola-detail-nilai" },
						{
							value: "penilai",
							label: `Penilai (${evaluators.departmentScores.length + evaluators.eventScores.length})`,
							testId: "kelola-detail-penilai",
						},
					]}
				/>
			)}

			{evaluators && view === "penilai" ? (
				<EvaluatorDetails data={evaluators} formatScore={formatScore} />
			) : (
				<>
					<div className="flex flex-col gap-1">
						<div className="flex items-center justify-between gap-2">
							<p className="rs-text-caption text-[var(--rs-ink-muted)]">
								{member.totalWeightedScore !== null
									? "Total nilai berbobot"
									: "Nilai berbobot sementara"}
							</p>
							{member.completionPercentage < 100 && (
								<Badge tone="warning">
									Data {Math.round(member.completionPercentage)}% lengkap
								</Badge>
							)}
						</div>
						<p className="rs-text-stat rs-tabular text-[var(--rs-ink)]">
							{formatScore(
								member.totalWeightedScore ?? member.knownWeightedPartial,
							)}
						</p>
					</div>
					<ValueList
						rows={[
							["Event Tahunan", formatScore(member.annualWeighted)],
							["Event Bulanan", formatScore(member.monthlyWeighted)],
							["Event Mingguan", formatScore(member.weeklyWeighted)],
							["Departemen", formatScore(member.departmentWeighted)],
							["GForm SR & Maba", formatScore(member.gformWeighted)],
						]}
					/>
					<section aria-label="Di luar nilai berbobot">
						<h3 className="rs-text-label text-[var(--rs-ink-muted)]">
							Di luar nilai berbobot
						</h3>
						<ValueList
							rows={[
								["Poin kehadiran", String(member.attendancePointsTotal)],
								[
									"Penyesuaian poin",
									adjustment > 0 ? `+${adjustment}` : String(adjustment),
								],
								[
									"Evaluasi eksternal",
									formatScore(member.externalScoreAverage),
								],
							]}
						/>
					</section>
					{!evaluators && (
						<p
							className="rs-text-meta text-[var(--rs-ink-muted)]"
							data-testid="kelola-privacy-notice"
						>
							Identitas penilai dan komentar mentah disembunyikan sesuai
							kebijakan privasi peran.
						</p>
					)}
				</>
			)}
		</div>
	);
}
