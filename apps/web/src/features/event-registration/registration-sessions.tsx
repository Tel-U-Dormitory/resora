"use client";

import { registrationSessionSchema } from "@resora/api/modules/activity/activity.contracts";
import { Input } from "@resora/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getPersonalTrpc, queryClient, trpcClient } from "@/utils/trpc";

const limit = 20;
const blank = {
	name: "",
	capacity: "",
	sessionId: undefined as string | undefined,
};

export function RegistrationSessions({
	accountId,
	departmentCode,
	eventId,
}: {
	accountId: string;
	departmentCode: string;
	eventId: string;
}) {
	const [page, setPage] = useState(0);
	const [draft, setDraft] = useState(blank);
	const [message, setMessage] = useState("");
	const [invalid, setInvalid] = useState<"name" | "capacity" | null>(null);
	const form = useRef<HTMLFormElement>(null);
	const saving = useRef(false);
	const api = getPersonalTrpc(accountId).activity;
	const prefix = [
		...api.listRegistrationSessions.pathKey(),
		departmentCode,
		eventId,
	];
	const input = { eventId, offset: page * limit, limit };
	const query = useQuery({
		queryKey: [...prefix, input.offset],
		queryFn: async ({ signal }) => {
			const result = await trpcClient.activity.listRegistrationSessions.query(
				input,
				{ signal },
			);
			if (
				result.scope.accountId !== accountId ||
				result.scope.departmentCode !== departmentCode ||
				result.scope.eventId !== eventId.toLowerCase()
			)
				throw new Error("REGISTRATION_SCOPE_CHANGED");
			return result;
		},
		refetchOnMount: "always",
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const save = useMutation(api.saveRegistrationSession.mutationOptions());
	const error = query.error ?? save.error;
	const code = error instanceof TRPCClientError ? error.data?.code : undefined;
	const denied =
		code === "NOT_FOUND" ||
		code === "FORBIDDEN" ||
		code === "UNAUTHORIZED" ||
		error?.message === "REGISTRATION_SCOPE_CHANGED";
	const data =
		query.isFetchedAfterMount &&
		!query.isFetching &&
		!query.isError &&
		!query.isPaused &&
		!denied
			? query.data
			: undefined;
	return (
		<Card className="resora-panel">
			<CardContent className="space-y-4">
				<h2 className="font-semibold text-base text-foreground">
					Kelas dan sesi pendaftaran
				</h2>
				{denied ? (
					<p role="alert">Kelas dan sesi event ini tidak dapat diakses.</p>
				) : query.isError || query.isPaused ? (
					<div className="space-y-2">
						<p role="alert">Kelas dan sesi belum dapat dimuat.</p>
						<Button variant="outline" onClick={() => void query.refetch()}>
							Coba kembali
						</Button>
					</div>
				) : (
					<>
						{!data ? (
							<p role="status">Memuat kelas dan sesi…</p>
						) : data.sessions.length === 0 ? (
							<p className="text-muted-foreground text-sm">
								Belum ada kelas atau sesi di halaman ini.
							</p>
						) : (
							<ul className="divide-y divide-border">
								{data.sessions.map((session) => (
									<li
										key={session.id}
										className="flex flex-wrap items-center justify-between gap-3 py-3"
									>
										<div className="min-w-0">
											<p className="break-words font-medium">{session.name}</p>
											<p className="text-muted-foreground text-sm">
												{session.capacity === null
													? "Tanpa batas kuota"
													: `Kuota ${session.capacity.toLocaleString("id-ID")}`}
											</p>
										</div>
										<Button
											variant="outline"
											disabled={save.isPending}
											aria-label={`Ubah ${session.name}`}
											onClick={() => {
												setDraft({
													sessionId: session.id,
													name: session.name,
													capacity: session.capacity?.toString() ?? "",
												});
												setInvalid(null);
												setMessage("");
												form.current?.querySelector("input")?.focus();
											}}
										>
											Ubah
										</Button>
									</li>
								))}
							</ul>
						)}
						{data && (page > 0 || data.hasMore) && (
							<div className="flex flex-wrap items-center gap-2">
								<Button
									variant="outline"
									disabled={page === 0}
									onClick={() => setPage(page - 1)}
								>
									Sebelumnya
								</Button>
								<span className="text-sm">Halaman {page + 1}</span>
								<Button
									variant="outline"
									disabled={!data.hasMore}
									onClick={() => setPage(page + 1)}
								>
									Berikutnya
								</Button>
							</div>
						)}
						{query.isFetchedAfterMount && (
							<form
								ref={form}
								noValidate
								className="space-y-3"
								onSubmit={async (event) => {
									event.preventDefault();
									if (saving.current) return;
									const quota = draft.capacity.trim();
									const parsed = registrationSessionSchema.safeParse({
										...draft,
										capacity:
											quota === ""
												? null
												: /^[0-9]+$/.test(quota)
													? Number(quota)
													: Number.NaN,
									});
									if (!parsed.success) {
										const field =
											parsed.error.issues[0]?.path[0] === "capacity"
												? "capacity"
												: "name";
										setInvalid(field);
										form.current
											?.querySelector<HTMLInputElement>(`[name="${field}"]`)
											?.focus();
										return;
									}
									saving.current = true;
									setMessage("");
									setInvalid(null);
									try {
										await save.mutateAsync({ eventId, session: parsed.data });
										setDraft(blank);
										setMessage("Kelas atau sesi tersimpan.");
										void queryClient.invalidateQueries({ queryKey: prefix });
									} catch {
										setMessage(
											"Kelas atau sesi belum tersimpan. Coba kembali.",
										);
									} finally {
										saving.current = false;
									}
								}}
							>
								<div className="grid gap-3 sm:grid-cols-2">
									<div className="space-y-1">
										<label
											htmlFor="registration-session-name"
											className="text-sm"
										>
											Nama kelas atau sesi
										</label>
										<Input
											id="registration-session-name"
											name="name"
											value={draft.name}
											maxLength={150}
											disabled={save.isPending}
											aria-invalid={invalid === "name"}
											aria-describedby={
												invalid === "name"
													? "registration-session-name-error"
													: undefined
											}
											onChange={(event) => {
												setDraft({ ...draft, name: event.target.value });
												setInvalid(null);
											}}
										/>
										{invalid === "name" && (
											<p
												id="registration-session-name-error"
												role="alert"
												className="text-destructive text-sm"
											>
												Masukkan nama kelas atau sesi.
											</p>
										)}
									</div>
									<div className="space-y-1">
										<label
											htmlFor="registration-session-capacity"
											className="text-sm"
										>
											Kuota per sesi
										</label>
										<Input
											id="registration-session-capacity"
											name="capacity"
											inputMode="numeric"
											value={draft.capacity}
											disabled={save.isPending}
											aria-invalid={invalid === "capacity"}
											aria-describedby={
												invalid === "capacity"
													? "registration-session-capacity-error"
													: undefined
											}
											onChange={(event) => {
												setDraft({ ...draft, capacity: event.target.value });
												setInvalid(null);
											}}
										/>
										{invalid === "capacity" ? (
											<p
												id="registration-session-capacity-error"
												role="alert"
												className="text-destructive text-sm"
											>
												Masukkan bilangan bulat positif yang valid.
											</p>
										) : (
											<p className="text-muted-foreground text-sm">
												Kosongkan untuk kuota tanpa batas.
											</p>
										)}
									</div>
								</div>
								<div className="flex flex-wrap gap-2">
									<Button
										type="submit"
										loading={save.isPending}
										disabled={save.isPending}
									>
										{draft.sessionId
											? "Simpan perubahan sesi"
											: "Tambah kelas atau sesi"}
									</Button>
									{draft.sessionId && (
										<Button
											type="button"
											variant="outline"
											disabled={save.isPending}
											onClick={() => {
												setDraft(blank);
												setInvalid(null);
												setMessage("");
											}}
										>
											Batal
										</Button>
									)}
								</div>
								{message && (
									<p
										role={save.isError ? "alert" : "status"}
										className="text-sm"
									>
										{message}
									</p>
								)}
							</form>
						)}
					</>
				)}
			</CardContent>
		</Card>
	);
}
