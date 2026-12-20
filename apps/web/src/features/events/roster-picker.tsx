"use client";

import { Minus, Plus } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { SelectField } from "@resora/ui/components/field";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Segmented } from "@resora/ui/components/segmented";
import * as React from "react";
import {
	type AudienceKind,
	type EventFormState,
	type EventScope,
	type Person,
	resolveRosterPreview,
} from "./event-form";

export interface CommitteeOption {
	id: string;
	name: string;
	memberCount: number;
}

interface RosterPickerProps {
	form: EventFormState;
	scope: EventScope;
	people: readonly Person[];
	departments: readonly string[];
	committees: readonly CommitteeOption[];
	committeeMemberIds: ReadonlySet<string> | null;
	committeeLoading: boolean;
	onChange: (patch: Partial<EventFormState>) => void;
	error?: string;
	committeeError?: string;
}

function toggle(list: readonly string[], value: string) {
	return list.includes(value)
		? list.filter((item) => item !== value)
		: [...list, value];
}

/**
 * Pemilih peserta (fitur-kegiatan-event §HCO/§ADAPTIF): konteks Struktural SR
 * atau Kepanitiaan, kriteria massal, lalu tambah/keluarkan individu. Pengecualian
 * mengalahkan penyertaan, sama seperti di server.
 */
export function RosterPicker({
	form,
	scope,
	people,
	departments,
	committees,
	committeeMemberIds,
	committeeLoading,
	onChange,
	error,
	committeeError,
}: RosterPickerProps) {
	const [query, setQuery] = React.useState("");
	const dtOnly = scope === "dt";

	const preview = React.useMemo(
		() => resolveRosterPreview(people, form, committeeMemberIds),
		[people, form, committeeMemberIds],
	);
	const previewIds = React.useMemo(
		() => new Set(preview.map((p) => p.userId)),
		[preview],
	);
	const peopleById = React.useMemo(
		() => new Map(people.map((p) => [p.userId, p])),
		[people],
	);

	const normalized = query.trim().toLowerCase();
	const matches = React.useMemo(() => {
		if (normalized.length < 2) return [];
		return people
			.filter(
				(p) =>
					p.name.toLowerCase().includes(normalized) ||
					p.nim.toLowerCase().includes(normalized),
			)
			.slice(0, 8);
	}, [people, normalized]);

	function addPerson(userId: string) {
		onChange({
			individuals: form.individuals.includes(userId)
				? form.individuals
				: [...form.individuals, userId],
			exclude: form.exclude.filter((id) => id !== userId),
		});
	}
	function excludePerson(userId: string) {
		onChange({
			individuals: form.individuals.filter((id) => id !== userId),
			exclude: form.exclude.includes(userId)
				? form.exclude
				: [...form.exclude, userId],
		});
	}
	function restorePerson(userId: string) {
		onChange({ exclude: form.exclude.filter((id) => id !== userId) });
	}

	const excludedPeople = form.exclude
		.map((id) => peopleById.get(id))
		.filter((p): p is Person => Boolean(p));

	return (
		<div className="flex flex-col gap-5" data-testid="roster-picker">
			{!dtOnly && (
				<div className="flex flex-col gap-2">
					<span className="rs-text-label text-[var(--rs-ink-muted)]">
						Konteks peserta
					</span>
					<Segmented<AudienceKind>
						ariaLabel="Konteks peserta"
						fullWidth
						value={form.audience}
						onValueChange={(audience) => onChange({ audience })}
						options={[
							{ value: "SR", label: "Struktural SR", testId: "aud-sr" },
							{
								value: "COMMITTEE",
								label: "Kepanitiaan",
								testId: "aud-committee",
							},
						]}
					/>
				</div>
			)}

			{dtOnly && (
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					Kegiatan ADAPTIF hanya untuk Dorm Team. Pilih semua DT aktif atau
					tambahkan DT satu per satu.
				</p>
			)}

			{form.audience === "COMMITTEE" && !dtOnly ? (
				<div className="flex flex-col gap-2">
					<SelectField
						label="Kepanitiaan"
						placeholder="Pilih kepanitiaan"
						value={form.committeeId ?? ""}
						error={committeeError}
						helper={
							committeeLoading
								? "Memuat anggota panitia…"
								: "Anggota panitia otomatis diundang."
						}
						onChange={(event) =>
							onChange({ committeeId: event.target.value || null })
						}
						options={[
							...committees.map((c) => ({
								value: c.id,
								label: `${c.name} (${c.memberCount} anggota)`,
							})),
						]}
					/>
				</div>
			) : (
				<div className="flex flex-col gap-2">
					<span className="rs-text-label text-[var(--rs-ink-muted)]">
						{dtOnly ? "Kriteria DT" : "Kriteria massal"}
					</span>
					<div className="flex flex-wrap gap-2">
						{!dtOnly && (
							<Chip
								selected={form.allSr}
								onSelectedChange={(allSr) => onChange({ allSr })}
							>
								Semua SR aktif
							</Chip>
						)}
						<Chip
							selected={form.allDt}
							onSelectedChange={(allDt) => onChange({ allDt })}
						>
							Semua DT aktif
						</Chip>
						{!dtOnly && (
							<>
								<Chip
									selected={form.inti}
									onSelectedChange={(inti) => onChange({ inti })}
								>
									INTI
								</Chip>
								<Chip
									selected={form.kadep}
									onSelectedChange={(kadep) => onChange({ kadep })}
								>
									KADEP lintas departemen
								</Chip>
							</>
						)}
					</div>
					{!dtOnly && departments.length > 0 && (
						<div className="flex flex-col gap-2">
							<span className="rs-text-meta text-[var(--rs-ink-muted)]">
								Per departemen
							</span>
							<div className="flex flex-wrap gap-2">
								{departments.map((code) => (
									<Chip
										key={code}
										selected={form.departments.includes(code)}
										onSelectedChange={() =>
											onChange({
												departments: toggle(form.departments, code),
											})
										}
									>
										{code}
									</Chip>
								))}
							</div>
						</div>
					)}
				</div>
			)}

			{error && (
				<p
					role="alert"
					className="rs-text-support rounded-rs-md bg-[var(--rs-danger-bg)] px-3 py-2.5 text-[var(--rs-danger-ink)]"
				>
					{error}
				</p>
			)}

			<div className="flex flex-col gap-2">
				<span className="rs-text-label text-[var(--rs-ink-muted)]">
					Tambah atau keluarkan individu
				</span>
				<SearchFilterBar
					ariaLabel="Cari orang"
					placeholder="Cari nama atau NIM (min. 2 huruf)…"
					value={query}
					onValueChange={setQuery}
				/>
				{normalized.length >= 2 && (
					<ul
						aria-label="Hasil pencarian"
						className="m-0 flex list-none flex-col p-0"
					>
						{matches.length === 0 && (
							<li className="rs-text-support py-2 text-[var(--rs-ink-muted)]">
								Tidak ada yang cocok.
							</li>
						)}
						{matches.map((person) => {
							const inRoster = previewIds.has(person.userId);
							const isExcluded = form.exclude.includes(person.userId);
							return (
								<li
									key={person.userId}
									className="flex items-center gap-3 border-[var(--rs-line)] border-b py-2 last:border-b-0"
								>
									<div className="grid min-w-0 flex-1">
										<span className="rs-text-item truncate text-[var(--rs-ink)]">
											{person.name}
										</span>
										<span className="rs-text-meta truncate text-[var(--rs-ink-muted)]">
											{person.nim} ·{" "}
											{person.positionCode === "DT"
												? "Dorm Team"
												: `${person.departmentCode} · ${person.positionCode}`}
										</span>
									</div>
									{isExcluded ? (
										<Button
											size="sm"
											variant="secondary"
											onClick={() => restorePerson(person.userId)}
											aria-label={`Batalkan pengecualian ${person.name}`}
										>
											Batalkan
										</Button>
									) : inRoster ? (
										<Button
											size="sm"
											variant="danger"
											leadingIcon={<Minus size={14} weight="bold" />}
											onClick={() => excludePerson(person.userId)}
											aria-label={`Keluarkan ${person.name}`}
										>
											Keluarkan
										</Button>
									) : (
										<Button
											size="sm"
											variant="tonal"
											leadingIcon={<Plus size={14} weight="bold" />}
											onClick={() => addPerson(person.userId)}
											aria-label={`Tambah ${person.name}`}
										>
											Tambah
										</Button>
									)}
								</li>
							);
						})}
					</ul>
				)}
			</div>

			{excludedPeople.length > 0 && (
				<div className="flex flex-col gap-2">
					<span className="rs-text-label text-[var(--rs-ink-muted)]">
						Dikeluarkan ({excludedPeople.length})
					</span>
					<div className="flex flex-wrap gap-2">
						{excludedPeople.map((person) => (
							<Chip
								key={person.userId}
								selected
								onSelectedChange={() => restorePerson(person.userId)}
								aria-label={`Batalkan pengecualian ${person.name}`}
							>
								{person.name}
							</Chip>
						))}
					</div>
				</div>
			)}

			<div className="flex flex-col gap-2" data-testid="roster-preview">
				<div className="flex items-center gap-2">
					<span className="rs-text-label text-[var(--rs-ink-muted)]">
						Pratinjau peserta
					</span>
					<Badge tone={preview.length > 0 ? "info" : "neutral"}>
						{preview.length} orang
					</Badge>
				</div>
				{preview.length === 0 ? (
					<EmptyState
						title="Belum ada peserta"
						description="Pilih kriteria atau tambahkan individu untuk melihat daftar undangan."
					/>
				) : (
					<ul
						aria-label="Daftar peserta"
						className="m-0 flex max-h-72 list-none flex-col overflow-y-auto p-0"
					>
						{preview.map((person) => (
							<li
								key={person.userId}
								className="flex items-center gap-3 border-[var(--rs-line)] border-b py-2 last:border-b-0"
							>
								<div className="grid min-w-0 flex-1">
									<span className="rs-text-item truncate text-[var(--rs-ink)]">
										{person.name}
									</span>
									<span className="rs-text-meta truncate text-[var(--rs-ink-muted)]">
										{person.nim} ·{" "}
										{person.positionCode === "DT"
											? "Dorm Team"
											: `${person.departmentCode} · ${person.positionCode}`}
									</span>
								</div>
								<Button
									size="sm"
									variant="ghost"
									onClick={() => excludePerson(person.userId)}
									aria-label={`Keluarkan ${person.name}`}
								>
									Keluarkan
								</Button>
							</li>
						))}
					</ul>
				)}
				<p className="rs-text-meta text-[var(--rs-ink-muted)]">
					Pratinjau ini hitungan awal. Daftar final dibekukan saat terbit, hanya
					akun aktif yang masuk.
				</p>
			</div>
		</div>
	);
}
