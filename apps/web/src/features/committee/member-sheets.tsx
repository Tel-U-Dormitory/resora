"use client";

import { Check, Trash, X } from "@phosphor-icons/react";
import { Avatar } from "@resora/ui/components/avatar";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { SelectField } from "@resora/ui/components/field";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Sheet } from "@resora/ui/components/sheet";
import { StatusDot } from "@resora/ui/components/status-dot";
import { cn } from "@resora/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { trpc } from "@/utils/trpc";

export type Option = { value: string; label: string };

export type CommitteeMember = {
	userId: string;
	divisionId: string;
	positionCode: string;
	name: string;
	nim: string;
	actorType: "SR" | "DT";
	buildingName: string | null;
	eligible: boolean;
};

type Candidate = {
	userId: string;
	name: string;
	nim: string;
	actorType: "SR" | "DT";
	buildingName: string | null;
};

export const MAX_BULK = 30;

function ErrorText({ error }: { error: string | null }) {
	if (!error) return null;
	return (
		<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
			{error}
		</p>
	);
}

/** Ketuk anggota → atur divisi & jabatan, atau keluarkan (16-IA-UI-Kepanitiaan §4.2). */
export function MemberSheet({
	member,
	divisions,
	positions,
	saving,
	error,
	onClose,
	onSave,
	onRemove,
}: {
	member: CommitteeMember | null;
	divisions: Option[];
	positions: Option[];
	saving: boolean;
	error: string | null;
	onClose: () => void;
	onSave: (divisionId: string, positionCode: string) => void;
	onRemove: () => void;
}) {
	const [divisionId, setDivisionId] = React.useState("");
	const [positionCode, setPositionCode] = React.useState("");
	React.useEffect(() => {
		if (member) {
			setDivisionId(member.divisionId);
			setPositionCode(member.positionCode);
		}
	}, [member]);
	const changed =
		member &&
		(divisionId !== member.divisionId || positionCode !== member.positionCode);
	// Jabatan nonaktif yang masih dipegang tetap bisa dipertahankan.
	const positionOptions =
		member && !positions.some((p) => p.value === member.positionCode)
			? [
					...positions,
					{ value: member.positionCode, label: member.positionCode },
				]
			: positions;

	return (
		<Sheet
			open={member !== null}
			onOpenChange={(open) => !open && onClose()}
			side="right"
			title="Atur anggota"
			footer={
				<>
					<Button
						variant="ghost"
						className="text-[var(--rs-danger-ink)]"
						leadingIcon={<Trash size={18} />}
						onClick={onRemove}
						data-testid="member-remove"
					>
						Keluarkan
					</Button>
					<Button variant="secondary" onClick={onClose}>
						Batal
					</Button>
					<Button
						variant="primary"
						disabled={!changed}
						loading={saving}
						loadingLabel="Menyimpan…"
						onClick={() => onSave(divisionId, positionCode)}
						data-testid="member-save"
					>
						Simpan
					</Button>
				</>
			}
		>
			{member && (
				<div className="flex flex-col gap-4" data-testid="member-sheet">
					<div className="flex items-center gap-3">
						<Avatar name={member.name} />
						<div className="min-w-0">
							<p className="rs-text-item text-[var(--rs-ink)]">{member.name}</p>
							<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
								{[
									member.nim,
									member.actorType === "DT" ? "Dormitory Team" : "SR",
									member.buildingName,
								]
									.filter(Boolean)
									.join(" · ")}
							</p>
							{!member.eligible && (
								<StatusDot
									tone="warning"
									label="Tidak aktif lagi: tidak ikut dinilai"
									className="rs-text-meta mt-1 text-[var(--rs-ink-muted)]"
								/>
							)}
						</div>
					</div>
					<SelectField
						id="member-edit-division"
						label="Divisi"
						value={divisionId}
						onChange={(e) => setDivisionId(e.target.value)}
						options={divisions}
					/>
					<SelectField
						id="member-edit-position"
						label="Jabatan"
						value={positionCode}
						onChange={(e) => setPositionCode(e.target.value)}
						options={positionOptions}
					/>
					<ErrorText error={error} />
				</div>
			)}
		</Sheet>
	);
}

/**
 * Tambah anggota massal: cari → centang (daftar dengan NIM & gedung) →
 * tray terpilih → divisi & jabatan → simpan (16-IA-UI-Kepanitiaan §5.3).
 */
export function AddMembersSheet({
	open,
	committeeId,
	divisions,
	positions,
	defaultDivisionId,
	saving,
	error,
	onClose,
	onSubmit,
}: {
	open: boolean;
	committeeId: string;
	divisions: Option[];
	positions: Option[];
	defaultDivisionId: string;
	saving: boolean;
	error: string | null;
	onClose: () => void;
	onSubmit: (input: {
		divisionId: string;
		positionCode: string;
		userIds: string[];
	}) => void;
}) {
	const [search, setSearch] = React.useState("");
	const [picked, setPicked] = React.useState<Candidate[]>([]);
	const [divisionId, setDivisionId] = React.useState(defaultDivisionId);
	const [positionCode, setPositionCode] = React.useState("ANGGOTA");
	React.useEffect(() => {
		if (open) {
			setSearch("");
			setPicked([]);
			setDivisionId(defaultDivisionId);
			setPositionCode(
				positions.some((p) => p.value === "ANGGOTA")
					? "ANGGOTA"
					: (positions[0]?.value ?? ""),
			);
		}
	}, [open, defaultDivisionId, positions]);
	const term = search.trim();
	const candidates = useQuery({
		...trpc.committee.candidates.queryOptions({ committeeId, search: term }),
		enabled: open && term.length >= 2,
		retry: false,
	});
	const pickedIds = new Set(picked.map((p) => p.userId));
	const full = picked.length >= MAX_BULK;
	function toggle(person: Candidate) {
		setPicked((cur) =>
			cur.some((p) => p.userId === person.userId)
				? cur.filter((p) => p.userId !== person.userId)
				: cur.length >= MAX_BULK
					? cur
					: [...cur, person],
		);
	}
	return (
		<Sheet
			open={open}
			onOpenChange={(next) => !next && onClose()}
			side="right"
			title="Tambah anggota"
			description={`Pilih sampai ${MAX_BULK} orang; semuanya masuk divisi dan jabatan yang sama.`}
			footer={
				<div className="flex w-full flex-col gap-3">
					{picked.length > 0 && (
						<div className="flex flex-col gap-2" data-testid="member-picked">
							<p className="rs-text-caption rs-tabular text-[var(--rs-ink-muted)]">
								{"Terpilih "}
								{picked.length}/{MAX_BULK}
							</p>
							<div className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
								{picked.map((person) => (
									<button
										key={person.userId}
										type="button"
										onClick={() => toggle(person)}
										aria-label={`Lepas ${person.name}`}
										className="rs-text-meta inline-flex cursor-pointer items-center gap-1 rounded-rs-full bg-[var(--rs-brand-tint)] py-1 pr-2 pl-3 text-[var(--rs-brand-ink)]"
									>
										{person.name}
										<X size={12} weight="bold" aria-hidden="true" />
									</button>
								))}
							</div>
						</div>
					)}
					<div className="grid grid-cols-2 gap-2">
						<SelectField
							id="member-division"
							label="Divisi"
							value={divisionId}
							onChange={(e) => setDivisionId(e.target.value)}
							options={divisions}
						/>
						<SelectField
							id="member-position"
							label="Jabatan"
							value={positionCode}
							onChange={(e) => setPositionCode(e.target.value)}
							options={positions}
						/>
					</div>
					<ErrorText error={error} />
					<div className="flex justify-end gap-2">
						<Button variant="secondary" onClick={onClose}>
							Batal
						</Button>
						<Button
							variant="primary"
							disabled={picked.length === 0 || !divisionId || !positionCode}
							loading={saving}
							loadingLabel="Menyimpan…"
							data-testid="member-add-submit"
							onClick={() =>
								onSubmit({
									divisionId,
									positionCode,
									userIds: picked.map((p) => p.userId),
								})
							}
						>
							{picked.length > 0 ? `Tambah ${picked.length} orang` : "Tambah"}
						</Button>
					</div>
				</div>
			}
		>
			<div className="flex flex-col gap-3">
				<SearchFilterBar
					id="member-search"
					ariaLabel="Cari nama atau NIM"
					placeholder="Cari nama atau NIM…"
					helper={term.length < 2 ? "Ketik minimal 2 huruf." : undefined}
					value={search}
					onValueChange={setSearch}
				/>
				{candidates.isFetching && !candidates.data ? (
					<LoadingBar label="Mencari kandidat" />
				) : term.length >= 2 && (candidates.data ?? []).length === 0 ? (
					<p className="rs-text-support py-2 text-[var(--rs-ink-muted)]">
						Nggak ada yang cocok, atau semuanya sudah jadi anggota.
					</p>
				) : (
					<ul className="-mx-2 flex flex-col" data-testid="member-candidates">
						{(candidates.data ?? []).map((person) => {
							const on = pickedIds.has(person.userId);
							return (
								<li key={person.userId}>
									<label className="flex w-full cursor-pointer items-center gap-3 rounded-rs-md px-2 py-2.5 text-left hover:bg-[var(--rs-line)]/40 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--rs-focus-color)]">
										<input
											type="checkbox"
											className="sr-only"
											aria-label={`${person.name}, ${person.nim}`}
											checked={on}
											disabled={!on && full}
											onChange={() => toggle(person)}
										/>
										<span
											aria-hidden="true"
											className={cn(
												"inline-flex size-5 shrink-0 items-center justify-center rounded-rs-xs border",
												on
													? "border-transparent bg-[var(--rs-brand)] text-white"
													: "border-[var(--rs-line-strong)]",
											)}
										>
											{on && <Check size={12} weight="bold" />}
										</span>
										<span className="min-w-0 flex-1">
											<span className="rs-text-item block truncate text-[var(--rs-ink)]">
												{person.name}
											</span>
											<span className="rs-text-meta rs-tabular block truncate text-[var(--rs-ink-muted)]">
												{[person.nim, person.buildingName]
													.filter(Boolean)
													.join(" · ")}
											</span>
										</span>
										{person.actorType === "DT" && <Badge tone="info">DT</Badge>}
									</label>
								</li>
							);
						})}
					</ul>
				)}
			</div>
		</Sheet>
	);
}
