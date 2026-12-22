"use client";

import { Button } from "@resora/ui/components/button";
import { SelectField, TextField } from "@resora/ui/components/field";
import { SectionCard } from "@resora/ui/components/section-card";
import { Sheet } from "@resora/ui/components/sheet";
import * as React from "react";

export type CommitteeCategory = "ANNUAL" | "MONTHLY" | "WEEKLY";
type BonusDefaults = Record<CommitteeCategory, { PIC: number; KADIV: number }>;

export const CATEGORY_OPTIONS: { value: CommitteeCategory; label: string }[] = [
	{ value: "ANNUAL", label: "Tahunan" },
	{ value: "MONTHLY", label: "Bulanan" },
	{ value: "WEEKLY", label: "Mingguan" },
];
const categoryLabel = (category: CommitteeCategory | null) =>
	CATEGORY_OPTIONS.find((o) => o.value === category)?.label ?? null;

const BONUS_ERROR = "Bonus harus angka 0–100.";

/** null = ikut bawaan; teks = angka yang diketik HCO. */
export type BonusDraft = string | null;

/** Teks → nilai tersimpan. Angka yang sama dengan bawaan tetap "ikut bawaan". */
export function parseBonus(
	draft: BonusDraft,
	fallback: number,
): { ok: true; value: number | null } | { ok: false } {
	if (draft === null || draft.trim() === "") return { ok: true, value: null };
	const value = Number(draft.trim().replace(",", "."));
	if (!Number.isFinite(value) || value < 0 || value > 100) return { ok: false };
	return { ok: true, value: value === fallback ? null : value };
}

export function BonusField({
	label,
	draft,
	fallback,
	onChange,
	testId,
}: {
	label: string;
	draft: BonusDraft;
	fallback: number;
	onChange: (next: BonusDraft) => void;
	testId?: string;
}) {
	const invalid = !parseBonus(draft, fallback).ok;
	return (
		<TextField
			label={label}
			inputMode="decimal"
			value={draft ?? String(fallback)}
			error={invalid ? BONUS_ERROR : undefined}
			helper={`Bawaan: ${fallback} poin`}
			onChange={(e) => onChange(e.target.value)}
			data-testid={testId}
		/>
	);
}

export interface BonusSettings {
	mainEvent: { id: string; title: string } | null;
	mainEventOptions: { id: string; title: string }[];
	/** Kategori berasal dari event utama, bukan dari kepanitiaan. */
	categoryFromEvent: boolean;
	category: CommitteeCategory | null;
	eventCategory: CommitteeCategory | null;
	bonusDefaults: BonusDefaults;
	picBonus: number | null;
	picBonusPoints: number;
	divisions: {
		id: string;
		name: string;
		kadivBonus: number | null;
		kadivBonusPoints: number;
	}[];
}

export interface BonusUpdate {
	mainEventId?: string | null;
	eventCategory?: CommitteeCategory | null;
	picBonus: number | null;
	divisions: { divisionId: string; kadivBonus: number | null }[];
}

/** Ringkasan bonus: event utama, lalu bonus PIC dan Kadiv tiap divisi. */
export function BonusCard({
	data,
	onEdit,
}: {
	data: BonusSettings;
	onEdit?: () => void;
}) {
	const category = categoryLabel(data.category);
	const rows: [label: string, value: string][] = [
		["PIC", `+${data.picBonusPoints}`],
		...data.divisions.map((d): [string, string] => [
			`Kadiv ${d.name}`,
			`+${d.kadivBonusPoints}`,
		]),
	];
	return (
		<SectionCard
			title="Bonus jabatan"
			data-testid="committee-bonus"
			trailing={
				onEdit ? (
					<Button
						variant="secondary"
						size="sm"
						onClick={onEdit}
						data-testid="committee-bonus-edit"
					>
						Atur
					</Button>
				) : undefined
			}
		>
			<div className="flex flex-col gap-3">
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					{data.mainEvent ? (
						<>
							Event utama:{" "}
							<strong className="text-[var(--rs-ink)]">
								{data.mainEvent.title}
							</strong>
							{category ? ` · ${category}` : ""}. Bonus dihitung setelah event
							ini selesai.
						</>
					) : onEdit && data.mainEventOptions.length > 0 ? (
						"Event utama belum dipilih, jadi bonus belum dihitung. Pilih lewat Atur."
					) : (
						"Belum ada event utama, jadi bonus belum dihitung."
					)}
				</p>
				<dl className="grid @min-[560px]:grid-cols-2 grid-cols-1 gap-x-6">
					{rows.map(([label, value]) => (
						<div
							key={label}
							className="flex min-h-10 items-center justify-between gap-3 border-[var(--rs-line)] border-t py-1.5"
						>
							<dt className="rs-text-body min-w-0 truncate text-[var(--rs-ink-muted)]">
								{label}
							</dt>
							<dd className="rs-text-item rs-tabular text-[var(--rs-ink)]">
								{value}
							</dd>
						</div>
					))}
				</dl>
			</div>
		</SectionCard>
	);
}

const NO_EVENT = "NONE";

/** Pasang dengan `key` baru tiap dibuka agar isian selalu dari data terbaru. */
export function BonusSheet({
	data,
	saving,
	error,
	onClose,
	onSave,
}: {
	data: BonusSettings;
	saving: boolean;
	error: string | null;
	onClose: () => void;
	onSave: (input: BonusUpdate) => void;
}) {
	const [mainEventId, setMainEventId] = React.useState(
		data.mainEvent?.id ?? NO_EVENT,
	);
	const [category, setCategory] = React.useState(data.eventCategory);
	const [pic, setPic] = React.useState<BonusDraft>(
		data.picBonus === null ? null : String(data.picBonus),
	);
	const [kadiv, setKadiv] = React.useState<Record<string, BonusDraft>>(() =>
		Object.fromEntries(
			data.divisions.map((d) => [
				d.id,
				d.kadivBonus === null ? null : String(d.kadivBonus),
			]),
		),
	);
	const mainChanged = mainEventId !== (data.mainEvent?.id ?? NO_EVENT);
	// Kategori event utama hanya diketahui server; pakai pilihan kepanitiaan
	// sampai event utama yang baru tersimpan.
	const effective =
		data.categoryFromEvent && !mainChanged ? data.category : category;
	const defaults = effective
		? data.bonusDefaults[effective]
		: { PIC: 0, KADIV: 0 };

	const picValue = parseBonus(pic, defaults.PIC);
	const divisions = data.divisions.map((d) => ({
		id: d.id,
		parsed: parseBonus(kadiv[d.id] ?? null, defaults.KADIV),
	}));
	const valid = picValue.ok && divisions.every((d) => d.parsed.ok);

	function submit() {
		if (!picValue.ok) return;
		onSave({
			...(mainChanged
				? { mainEventId: mainEventId === NO_EVENT ? null : mainEventId }
				: {}),
			...(category !== data.eventCategory ? { eventCategory: category } : {}),
			picBonus: picValue.value,
			divisions: divisions.flatMap(({ id, parsed }) =>
				parsed.ok ? [{ divisionId: id, kadivBonus: parsed.value }] : [],
			),
		});
	}

	return (
		<Sheet
			open
			onOpenChange={(open) => !open && onClose()}
			side="right"
			title="Atur bonus jabatan"
			description="Bonus menambah total nilai PIC dan Kadiv satu kali per kepanitiaan."
			footer={
				<>
					<Button variant="secondary" onClick={onClose}>
						Batal
					</Button>
					<Button
						variant="primary"
						loading={saving}
						disabled={!valid}
						onClick={submit}
						data-testid="committee-bonus-save"
					>
						Simpan
					</Button>
				</>
			}
		>
			<div className="flex flex-col gap-4">
				<SelectField
					id="bonus-main-event"
					label="Event utama"
					value={mainEventId}
					onChange={(e) => setMainEventId(e.target.value)}
					helper="Bonus masuk ke periode saat event ini selesai. Bila event batal, pilih “Belum ada”."
					options={[
						{ value: NO_EVENT, label: "Belum ada" },
						...data.mainEventOptions.map((e) => ({
							value: e.id,
							label: e.title,
						})),
					]}
				/>
				{data.categoryFromEvent && !mainChanged ? (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						Kategori mengikuti event utama:{" "}
						<strong className="text-[var(--rs-ink)]">
							{categoryLabel(data.category)}
						</strong>
						.
					</p>
				) : (
					<SelectField
						id="bonus-category"
						label="Kategori kepanitiaan"
						value={category ?? ""}
						onChange={(e) => setCategory(e.target.value as CommitteeCategory)}
						helper="Dipakai bila event utama belum punya kategori sendiri."
						options={CATEGORY_OPTIONS}
					/>
				)}
				<BonusField
					label="Bonus PIC"
					draft={pic}
					fallback={defaults.PIC}
					onChange={setPic}
					testId="bonus-pic-input"
				/>
				{data.divisions.map((d) => (
					<BonusField
						key={d.id}
						label={`Bonus Kadiv ${d.name}`}
						draft={kadiv[d.id] ?? null}
						fallback={defaults.KADIV}
						onChange={(next) => setKadiv((cur) => ({ ...cur, [d.id]: next }))}
						testId={`bonus-kadiv-${d.name}`}
					/>
				))}
				{error && (
					<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
						{error}
					</p>
				)}
			</div>
		</Sheet>
	);
}
