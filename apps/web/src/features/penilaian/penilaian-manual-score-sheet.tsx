"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { FieldGroup } from "./penilaian-shared";
import { penilaianErrorMessage } from "./penilaian-ui";

export function ManualScoreSheet({
	open,
	onOpenChange,
	evaluationPeriodId,
	members,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	evaluationPeriodId: string;
	members: Array<{
		userId: string;
		name: string;
		nim: string;
		departmentCode: string;
	}>;
}) {
	const queryClient = useQueryClient();
	const [targetKind, setTargetKind] = useState<"EVENT" | "DEPARTMENT">(
		"DEPARTMENT",
	);
	const [periodEventId, setPeriodEventId] = useState("");
	const [quarterNumber, setQuarterNumber] = useState("1");
	const [targetUserId, setTargetUserId] = useState("");
	const [commitment, setCommitment] = useState("85");
	const [teamwork, setTeamwork] = useState("85");
	const [attitude, setAttitude] = useState("85");
	const [contribution, setContribution] = useState("85");
	const [comment, setComment] = useState("");
	const [reason, setReason] = useState("");

	const eventsQuery = useQuery({
		...trpc.penilaian.candidateEvents.queryOptions({ evaluationPeriodId }),
		enabled: open && targetKind === "EVENT",
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const configuredEvents = (eventsQuery.data ?? []).filter(
		(ev) => ev.configured !== null,
	);

	const upsertManual = useMutation({
		...trpc.penilaian.upsertManualScore.mutationOptions(),
		onSuccess: () => {
			toast.success("Nilai manual berhasil disimpan dan dicatat ke audit log.");
			setReason("");
			setComment("");
			onOpenChange(false);
			void queryClient.invalidateQueries({
				queryKey: trpc.penilaian.pathKey(),
			});
		},
		onError: (err) => toast.error(penilaianErrorMessage(err)),
	});

	const handleSubmit = () => {
		const parseScore = (v: string) =>
			Math.min(100, Math.max(0, Number(v) || 0));
		upsertManual.mutate({
			evaluationPeriodId,
			targetKind,
			periodEventId: targetKind === "EVENT" ? periodEventId : undefined,
			quarterNumber:
				targetKind === "DEPARTMENT"
					? Math.max(1, Number(quarterNumber) || 1)
					: undefined,
			targetUserId,
			commitment: parseScore(commitment),
			teamwork: parseScore(teamwork),
			attitude: parseScore(attitude),
			contribution: parseScore(contribution),
			comment: comment.trim() || null,
			reason: reason.trim(),
		});
	};

	const canSubmit =
		Boolean(targetUserId) &&
		reason.trim().length >= 3 &&
		(targetKind === "DEPARTMENT" || Boolean(periodEventId));

	return (
		<BottomSheet
			open={open}
			onOpenChange={onOpenChange}
			title="Input / Edit Nilai Manual"
			description="Khusus Kadep HCO, Superadmin, atau anggota HCO berizin. Setiap perubahan wajib beralasan dan tercatat di audit log."
			footer={
				<Button
					type="button"
					fullWidth
					size="lg"
					loading={upsertManual.isPending}
					disabled={!canSubmit}
					leftIcon={<Save className="size-4" aria-hidden="true" />}
					onClick={handleSubmit}
				>
					Simpan Nilai Manual
				</Button>
			}
		>
			<div className="space-y-3.5">
				<FieldGroup label="Komponen Penilaian">
					<Select
						value={targetKind}
						onChange={(e) => setTargetKind(e.target.value as typeof targetKind)}
					>
						<option value="DEPARTMENT">Penilaian Departemen (25%)</option>
						<option value="EVENT">Penilaian Event (25% / 10%)</option>
					</Select>
				</FieldGroup>

				{targetKind === "EVENT" ? (
					<FieldGroup label="Pilih Event Terkategori">
						<Select
							value={periodEventId}
							onChange={(e) => setPeriodEventId(e.target.value)}
						>
							<option value="">Pilih event…</option>
							{configuredEvents.map((ev) => (
								<option key={ev.configured!.id} value={ev.configured!.id}>
									{ev.title} ({ev.configured!.category})
								</option>
							))}
						</Select>
					</FieldGroup>
				) : (
					<FieldGroup label="Triwulan Ke-">
						<Input
							type="number"
							min={1}
							max={12}
							value={quarterNumber}
							onChange={(e) => setQuarterNumber(e.target.value)}
						/>
					</FieldGroup>
				)}

				<FieldGroup label="SR Target">
					<Select
						value={targetUserId}
						onChange={(e) => setTargetUserId(e.target.value)}
					>
						<option value="">Pilih SR target…</option>
						{members.map((m) => (
							<option key={m.userId} value={m.userId}>
								{m.name} ({m.nim} · {m.departmentCode})
							</option>
						))}
					</Select>
				</FieldGroup>

				<div className="grid grid-cols-2 gap-3">
					<FieldGroup label="Komitmen (0–100)">
						<Input
							type="number"
							min={0}
							max={100}
							value={commitment}
							onChange={(e) => setCommitment(e.target.value)}
						/>
					</FieldGroup>
					<FieldGroup label="Teamwork (0–100)">
						<Input
							type="number"
							min={0}
							max={100}
							value={teamwork}
							onChange={(e) => setTeamwork(e.target.value)}
						/>
					</FieldGroup>
					<FieldGroup label="Sikap (0–100)">
						<Input
							type="number"
							min={0}
							max={100}
							value={attitude}
							onChange={(e) => setAttitude(e.target.value)}
						/>
					</FieldGroup>
					<FieldGroup label="Kontribusi (0–100)">
						<Input
							type="number"
							min={0}
							max={100}
							value={contribution}
							onChange={(e) => setContribution(e.target.value)}
						/>
					</FieldGroup>
				</div>

				<FieldGroup label="Komentar / Catatan (Opsional)">
					<Textarea
						rows={2}
						placeholder="Catatan kinerja opsional…"
						value={comment}
						onChange={(e) => setComment(e.target.value)}
					/>
				</FieldGroup>

				<FieldGroup label="Alasan Input/Edit Manual (Wajib)">
					<Input
						placeholder="Mis. Penilai event 0 orang pasca tenggat, diisi berdasarkan berita acara HCO"
						value={reason}
						onChange={(e) => setReason(e.target.value)}
					/>
				</FieldGroup>
			</div>
		</BottomSheet>
	);
}
