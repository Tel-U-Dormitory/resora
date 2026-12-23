"use client";

import { LockSimple } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { kelolaErrorMessage } from "@/features/penilaian-kelola/kelola-errors";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

export interface LockSchedule {
	enabled: boolean;
	daysAfterEnd: number;
	reminderDays: number[];
}

const longDate = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "long",
	timeZone: "UTC",
});

/** Tanggal kalender (YYYY-MM-DD) → "7 Oktober 2026". */
export function formatDay(day: string) {
	return longDate.format(new Date(`${day}T00:00:00Z`));
}

function addDays(day: string, days: number) {
	return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000)
		.toISOString()
		.slice(0, 10);
}

/** Jadwal kunci otomatis dan pengingat satu periode (Pedoman §10.3). */
export function LockScheduleCard({
	period,
}: {
	period: {
		id: string;
		endsOn: string | null;
		isLocked: boolean;
		lockSchedule: LockSchedule;
	};
}) {
	const queryClient = useQueryClient();
	const saved = period.lockSchedule;
	const [enabled, setEnabled] = React.useState(saved.enabled);
	const [days, setDays] = React.useState(String(saved.daysAfterEnd));
	const [reminders, setReminders] = React.useState(
		saved.reminderDays.join(", "),
	);
	const [reason, setReason] = React.useState("");
	const [error, setError] = React.useState<string | null>(null);
	const mutation = useMutation(
		trpc.penilaian.updatePeriodConfig.mutationOptions(),
	);

	const daysAfterEnd = Number(days);
	const daysValid =
		Number.isInteger(daysAfterEnd) && daysAfterEnd >= 1 && daysAfterEnd <= 60;
	const lastDay =
		period.endsOn && daysValid ? addDays(period.endsOn, daysAfterEnd) : null;
	const today = new Date().toLocaleDateString("en-CA", {
		timeZone: "Asia/Jakarta",
	});
	const alreadyPast = enabled && lastDay !== null && lastDay < today;

	async function save(e: React.FormEvent) {
		e.preventDefault();
		setError(null);
		const reminderDays = reminders
			.split(/[\s,]+/)
			.filter(Boolean)
			.map(Number);
		if (!daysValid) {
			setError("Isi hari kunci antara 1 dan 60.");
			return;
		}
		if (
			reminderDays.length > 5 ||
			reminderDays.some(
				(day) => !Number.isInteger(day) || day < 1 || day > daysAfterEnd,
			)
		) {
			setError(
				`Isi paling banyak 5 hari pengingat, masing-masing 1 sampai ${daysAfterEnd}.`,
			);
			return;
		}
		if (reason.trim().length < 3) {
			setError("Isi alasan perubahan minimal 3 karakter.");
			return;
		}
		try {
			await mutation.mutateAsync({
				evaluationPeriodId: period.id,
				lockSchedule: { enabled, daysAfterEnd, reminderDays },
				reason: reason.trim(),
			});
		} catch (cause) {
			setError(kelolaErrorMessage(cause));
			return;
		}
		setReason("");
		await queryClient.invalidateQueries({ queryKey: [["penilaian"]] });
		notify.success("Jadwal kunci disimpan.");
	}

	return (
		<Card
			as="section"
			aria-label="Jadwal kunci otomatis"
			data-testid="lock-schedule-card"
		>
			<CardHeader
				title="Jadwal kunci otomatis"
				action={
					<LockSimple
						size={20}
						className="text-[var(--rs-ink-muted)]"
						aria-hidden="true"
					/>
				}
			>
				<p
					className="rs-text-support mt-1 text-[var(--rs-ink-muted)]"
					data-testid="lock-schedule-summary"
				>
					{!enabled
						? "Periode ini hanya dikunci secara manual."
						: lastDay
							? `Penilai bisa mengisi sampai ${formatDay(lastDay)} pukul 23.59 WIB, lalu periode dikunci otomatis.`
							: "Periode ini belum punya tanggal selesai, jadi belum bisa dikunci otomatis."}
				</p>
			</CardHeader>
			<CardBody className="pt-0">
				<form
					className="flex flex-col gap-4"
					noValidate
					onSubmit={(e) => void save(e)}
				>
					<div>
						<Chip
							selected={enabled}
							disabled={period.isLocked}
							onClick={() => setEnabled((v) => !v)}
							data-testid="lock-schedule-enabled"
						>
							Kunci otomatis
						</Chip>
					</div>
					{enabled && (
						<div className="grid gap-3 sm:grid-cols-2">
							<TextField
								id="lock-days"
								label="Dikunci setelah berakhir (hari)"
								type="number"
								min={1}
								max={60}
								disabled={period.isLocked}
								value={days}
								onChange={(e) => setDays(e.target.value)}
								data-testid="lock-days-input"
							/>
							<TextField
								id="lock-reminders"
								label="Pengingat pada hari ke-"
								disabled={period.isLocked}
								value={reminders}
								onChange={(e) => setReminders(e.target.value)}
								helper="Pisahkan dengan koma, misalnya 3, 6. Kosongkan bila tidak perlu."
								data-testid="lock-reminders-input"
							/>
						</div>
					)}
					{alreadyPast && !period.isLocked && (
						<p
							className="rs-text-support rounded-rs-md bg-[var(--rs-warning-bg)] px-3 py-2.5 text-[var(--rs-warning-ink)]"
							data-testid="lock-schedule-past"
						>
							Tanggal itu sudah lewat. Periode akan dikunci dalam beberapa menit
							setelah disimpan.
						</p>
					)}
					<TextAreaField
						id="lock-schedule-reason"
						label="Alasan perubahan (wajib)"
						rows={2}
						disabled={period.isLocked}
						value={reason}
						onChange={(e) => setReason(e.target.value)}
						placeholder="Contoh: Penilai diberi waktu tambahan."
						data-testid="lock-schedule-reason"
					/>
					{error && (
						<p
							role="alert"
							className="rs-text-support rounded-rs-md bg-[var(--rs-danger-bg)] px-3 py-2.5 text-[var(--rs-danger-ink)]"
						>
							{error}
						</p>
					)}
					<div className="flex justify-end">
						<Button
							type="submit"
							variant="secondary"
							className="w-full sm:w-auto"
							disabled={period.isLocked}
							loading={mutation.isPending}
							data-testid="save-lock-schedule-btn"
						>
							Simpan jadwal
						</Button>
					</div>
				</form>
			</CardBody>
		</Card>
	);
}
