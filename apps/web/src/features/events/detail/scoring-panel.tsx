"use client";

import { Select } from "@resora/ui/components/select";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { EventDetailView } from "./detail-model";

const labels = {
	INCLUDED: "Masukkan dalam penilaian",
	EXCLUDED: "Tidak dihitung dalam penilaian",
};

// Pedoman §7.1–7.2: the activity type decides the maximum attendance points.
const activityLabels = {
	REGULAR_EVENT: "Event (10 poin bila seluruh SR, 6 bila sebagian SR)",
	RAPAT_ALL_PANITIA: "Rapat All Panitia (maks. 10 poin)",
	SIDAK: "Sidak (seluruh SR, maks. 10 poin)",
	RAPAT_DEPARTEMEN: "Rapat divisi/departemen (tidak dihitung)",
} as const;
type ActivityClassification = keyof typeof activityLabels;
function isActivityClassification(
	value: unknown,
): value is ActivityClassification {
	return typeof value === "string" && value in activityLabels;
}

export function ScoringPanel({ view }: { view: EventDetailView }) {
	const { eventId, event, data, busy, activeAction, scoring, act, setError } =
		view;
	const classification: ActivityClassification =
		event.activityClassification ?? "REGULAR_EVENT";
	return (
		<Card>
			<CardHeader
				title="Penilaian Kehadiran"
				description="Event yang dimasukkan akan diperhitungkan dalam rekap poin kehadiran SR."
			/>
			<CardContent className="space-y-4">
				<p className="text-body">
					Status:{" "}
					{event.attendanceScoringMode
						? labels[event.attendanceScoringMode]
						: "Belum diklasifikasikan"}
				</p>
				<p className="text-body">
					Jenis kegiatan: {activityLabels[classification]}
				</p>
				{data.canManageScoringMode && (
					<form
						key={`${eventId}:${event.attendanceScoringMode}:${classification}`}
						className="space-y-4"
						onSubmit={(e) => {
							e.preventDefault();
							if (busy) return;
							const form = new FormData(e.currentTarget);
							const scoringMode = form.get("scoringMode");
							const activity =
								form.get("activityClassification") ?? classification;
							if (scoringMode !== "INCLUDED" && scoringMode !== "EXCLUDED") {
								setError("Pilih penilaian kehadiran terlebih dahulu.");
								return;
							}
							if (!isActivityClassification(activity)) {
								setError("Pilih jenis kegiatan terlebih dahulu.");
								return;
							}
							if (
								activity === "RAPAT_DEPARTEMEN" &&
								scoringMode === "INCLUDED"
							) {
								setError(
									"Rapat divisi/departemen tidak dihitung dalam penilaian kehadiran.",
								);
								return;
							}
							if (
								scoringMode === event.attendanceScoringMode &&
								activity === classification
							)
								return;
							void act(
								"scoring",
								"Penilaian kehadiran berhasil disimpan.",
								() =>
									scoring.mutateAsync(
										activity === classification
											? { eventId, scoringMode }
											: {
													eventId,
													scoringMode,
													activityClassification: activity,
												},
									),
							);
						}}
					>
						<label
							htmlFor="attendance-scoring-mode"
							className="block space-y-2 text-body"
						>
							Penilaian kehadiran
							<Select
								id="attendance-scoring-mode"
								name="scoringMode"
								required
								disabled={busy}
								defaultValue={event.attendanceScoringMode ?? ""}
							>
								<option value="" disabled>
									Belum diklasifikasikan
								</option>
								{Object.entries(labels).map(([value, label]) => (
									<option key={value} value={value}>
										{label}
									</option>
								))}
							</Select>
						</label>
						<label
							htmlFor="attendance-activity-classification"
							className="block space-y-2 text-body"
						>
							Jenis kegiatan
							<Select
								id="attendance-activity-classification"
								name="activityClassification"
								required
								disabled={busy}
								defaultValue={classification}
							>
								{Object.entries(activityLabels).map(([value, label]) => (
									<option key={value} value={value}>
										{label}
									</option>
								))}
							</Select>
						</label>
						<Button
							type="submit"
							disabled={busy}
							loading={activeAction === "scoring"}
						>
							Simpan penilaian
						</Button>
					</form>
				)}
			</CardContent>
		</Card>
	);
}
