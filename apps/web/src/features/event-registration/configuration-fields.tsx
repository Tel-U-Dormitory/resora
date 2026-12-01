"use client";

import { DateTimePicker } from "@resora/ui/components/date-time-picker";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { useId } from "react";
import { Card, CardContent } from "@/components/ui/card";
import type {
	RegistrationDraft,
	RegistrationErrors,
} from "./configuration-model";

export function RegistrationFields({
	draft,
	errors,
	disabled,
	onChange,
}: {
	draft: RegistrationDraft;
	errors: RegistrationErrors;
	disabled: boolean;
	onChange: (draft: RegistrationDraft) => void;
}) {
	const id = useId();
	return (
		<Card>
			<div className="space-y-1 border-border border-b p-5">
				<h2 className="font-semibold text-base">Pengaturan pendaftaran</h2>
				<p className="text-muted-foreground text-sm">
					Pengaturan ini disimpan terpisah dari publikasi event.
				</p>
			</div>
			<CardContent className="grid min-w-0 gap-5">
				<label className="flex min-h-11 items-center gap-3 text-sm">
					<input
						type="checkbox"
						className="focus-ring size-4 accent-primary"
						checked={draft.enabled}
						disabled={disabled}
						onChange={(event) =>
							onChange({ ...draft, enabled: event.target.checked })
						}
					/>
					Aktifkan pendaftaran
				</label>
				{draft.waitingListEnabled !== undefined && (
					<div className="space-y-1">
						<label className="flex min-h-11 items-center gap-3 text-sm">
							<input
								type="checkbox"
								className="focus-ring size-4 accent-primary"
								checked={draft.waitingListEnabled}
								disabled={disabled}
								aria-describedby={`${id}-waiting-list`}
								onChange={(event) =>
									onChange({
										...draft,
										waitingListEnabled: event.target.checked,
									})
								}
							/>
							Siapkan daftar tunggu
						</label>
						<p
							id={`${id}-waiting-list`}
							className="text-muted-foreground text-sm"
						>
							Pengaturan ini disimpan untuk event ini. Pendaftaran daftar tunggu
							belum tersedia.
						</p>
					</div>
				)}
				{draft.confirmationRequired !== undefined && (
					<div className="space-y-1">
						<label className="flex min-h-11 items-center gap-3 text-sm">
							<input
								type="checkbox"
								className="focus-ring size-4 accent-primary"
								checked={draft.confirmationRequired}
								disabled={disabled}
								aria-invalid={Boolean(errors.confirmationRequired)}
								aria-describedby={`${id}-confirmation`}
								onChange={(event) =>
									onChange({
										...draft,
										confirmationRequired: event.target.checked,
									})
								}
							/>
							Wajibkan konfirmasi ulang
						</label>
						{errors.confirmationRequired ? (
							<p
								id={`${id}-confirmation`}
								role="alert"
								className="text-destructive text-sm"
							>
								{errors.confirmationRequired}
							</p>
						) : (
							<p
								id={`${id}-confirmation`}
								className="text-muted-foreground text-sm"
							>
								Tersimpan untuk event dengan kuota terbatas. Konfirmasi oleh
								peserta belum tersedia.
							</p>
						)}
					</div>
				)}
				<label className="flex min-h-11 items-center gap-3 text-sm">
					<input
						type="checkbox"
						className="focus-ring size-4 accent-primary"
						checked={draft.hasWindow}
						disabled={disabled}
						onChange={(event) =>
							onChange({ ...draft, hasWindow: event.target.checked })
						}
					/>
					Atur jadwal pendaftaran
				</label>
				{!draft.hasWindow && (
					<p className="text-muted-foreground text-sm">
						Jadwal pendaftaran belum diatur.
					</p>
				)}
				{draft.hasWindow && (
					<div className="grid min-w-0 gap-4 sm:grid-cols-2">
						{(
							[
								["opensAt", "Pendaftaran dibuka (WIB)"],
								["closesAt", "Pendaftaran ditutup (WIB)"],
							] as const
						).map(([key, label]) => (
							<div key={key} className="min-w-0 space-y-2">
								<label htmlFor={`${id}-${key}`} className="font-medium text-sm">
									{label}
								</label>
								<DateTimePicker
									id={`${id}-${key}`}
									label={label}
									seconds
									value={draft[key]}
									disabled={disabled}
									aria-invalid={Boolean(errors[key])}
									aria-describedby={
										errors[key] ? `${id}-${key}-error` : undefined
									}
									onChange={(value) => onChange({ ...draft, [key]: value })}
								/>
								{errors[key] && (
									<p
										id={`${id}-${key}-error`}
										role="alert"
										className="text-destructive text-sm"
									>
										{errors[key]}
									</p>
								)}
							</div>
						))}
					</div>
				)}
				<div className="grid min-w-0 gap-4 sm:grid-cols-2">
					<label
						htmlFor={`${id}-quota`}
						className="grid gap-2 self-start font-medium text-sm"
					>
						Kuota pendaftaran
						<Select
							id={`${id}-quota`}
							className="min-h-11"
							value={draft.limited ? "limited" : "unlimited"}
							disabled={disabled}
							onChange={(event) =>
								onChange({
									...draft,
									limited: event.target.value === "limited",
								})
							}
						>
							<option value="unlimited">Tanpa batas kuota</option>
							<option value="limited">Kuota terbatas</option>
						</Select>
					</label>
					{draft.limited && (
						<div className="grid content-start gap-2">
							<label htmlFor={`${id}-capacity`} className="font-medium text-sm">
								Jumlah maksimal peserta
							</label>
							<Input
								id={`${id}-capacity`}
								className="min-h-11"
								inputMode="numeric"
								value={draft.capacity}
								disabled={disabled}
								aria-invalid={Boolean(errors.capacity)}
								aria-describedby={
									errors.capacity ? `${id}-capacity-error` : undefined
								}
								onChange={(event) =>
									onChange({ ...draft, capacity: event.target.value })
								}
							/>
							{errors.capacity && (
								<p
									id={`${id}-capacity-error`}
									role="alert"
									className="text-destructive text-sm"
								>
									{errors.capacity}
								</p>
							)}
						</div>
					)}
				</div>
			</CardContent>
		</Card>
	);
}
