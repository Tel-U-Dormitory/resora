"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { ArrowLeft, ClipboardList } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getPersonalTrpc, queryClient, trpcClient } from "@/utils/trpc";
import { RegistrationFields } from "./configuration-fields";
import {
	capacityBelowRegistrations,
	configurationMatchesScope,
	parseRegistrationDraft,
	type RegistrationDraft,
	type RegistrationErrors,
	registrationDraft,
} from "./configuration-model";
import { RegistrationCapacitySummary } from "./registration-capacity-summary";
import { RegistrationSessions } from "./registration-sessions";

const scopeChangedMessage = "REGISTRATION_SCOPE_CHANGED";

function errorCode(error: unknown) {
	return error instanceof TRPCClientError ? error.data?.code : undefined;
}

function isDenied(code: unknown) {
	return code === "UNAUTHORIZED" || code === "FORBIDDEN";
}

function useRegistrationConfiguration(eventId: string, accountId: string) {
	return useQuery({
		...getPersonalTrpc(accountId).activity.getConfiguration.queryOptions({
			eventId,
		}),
		refetchOnMount: "always",
		retry: false,
		meta: { errorHandledLocally: true },
	});
}

export function RegistrationSettingsLink({
	eventId,
	accountId,
}: {
	eventId: string;
	accountId: string;
}) {
	const config = useRegistrationConfiguration(eventId, accountId);
	if (!config.isFetchedAfterMount || config.isError || !config.data)
		return null;
	return (
		<Link
			href={`/events/${eventId}/registration`}
			className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 font-semibold text-foreground text-xs transition-colors hover:border-border-control hover:bg-surface-subtle sm:min-h-9 sm:rounded-lg"
		>
			<ClipboardList size={15} aria-hidden="true" />
			Pengaturan pendaftaran
		</Link>
	);
}

export function RegistrationSettings({
	eventId,
	accountId,
	departmentCode,
}: {
	eventId: string;
	accountId: string;
	departmentCode: string;
}) {
	const api = getPersonalTrpc(accountId);
	const input = { eventId };
	const key = [
		...api.activity.getConfiguration.queryKey(input),
		departmentCode,
	];
	const configuration = useQuery({
		queryKey: key,
		queryFn: async ({ signal }) => {
			const result = await trpcClient.activity.getConfiguration.query(input, {
				signal,
			});
			if (!configurationMatchesScope(result, eventId, departmentCode))
				throw new Error(scopeChangedMessage);
			return result;
		},
		refetchOnMount: "always",
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const save = useMutation(api.activity.configure.mutationOptions());
	const confirmed = configuration.data;
	const [edit, setEdit] = useState<{
		draft: RegistrationDraft;
		base: typeof confirmed;
	} | null>(null);
	const [errors, setErrors] = useState<RegistrationErrors>({});
	const [saved, setSaved] = useState(false);
	const lock = useRef(false);
	const form = useRef<HTMLFormElement>(null);
	const draft =
		edit?.draft ?? (confirmed ? registrationDraft(confirmed) : null);
	const saveCode = errorCode(save.error);
	const readCode = errorCode(configuration.error);
	const unavailable = saveCode === "NOT_FOUND" || readCode === "NOT_FOUND";
	const scopeChanged = configuration.error?.message === scopeChangedMessage;
	const denied = isDenied(saveCode) || isDenied(readCode) || scopeChanged;
	const capacityConflict =
		saveCode === "CONFLICT" &&
		save.error?.message === "CAPACITY_BELOW_REGISTRATIONS";
	const loading =
		!configuration.isFetchedAfterMount &&
		!configuration.isPaused &&
		!configuration.isError;
	const canShowDraft = configuration.isFetchedAfterMount && draft;
	return (
		<section className="resora-page min-w-0 space-y-5">
			<div className="space-y-3">
				<Link
					href="/events?view=registration"
					className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg font-medium text-muted-foreground text-sm transition-colors hover:text-foreground sm:min-h-9"
				>
					<ArrowLeft size={16} aria-hidden="true" />
					Kembali ke daftar pendaftaran
				</Link>
				<header className="flex flex-wrap items-start justify-between gap-3">
					<h1 className="font-bold text-2xl tracking-tight">
						Kelola pendaftaran event
					</h1>
					{confirmed && !loading && !unavailable && !denied && (
						<Link
							href={`/events/${eventId}/registration?view=report`}
							className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-4 font-semibold text-foreground text-xs transition-colors hover:border-border-control hover:bg-surface-subtle sm:min-h-9 sm:rounded-lg"
						>
							<ClipboardList size={15} aria-hidden="true" />
							Rekap pendaftaran
						</Link>
					)}
				</header>
			</div>
			{loading && (
				<div role="status">
					<span className="sr-only">Memuat konfigurasi…</span>
					<Skeleton className="h-52 w-full" />
				</div>
			)}
			{!loading && (unavailable || denied || !canShowDraft) && (
				<Card>
					<CardContent className="space-y-3">
						<p role={unavailable ? "status" : "alert"} className="text-sm">
							{unavailable
								? "Pengaturan pendaftaran belum tersedia untuk event ini."
								: denied
									? "Akun ini tidak memiliki akses ke pengaturan pendaftaran event ini."
									: configuration.isPaused
										? "Sambungkan kembali ke internet untuk memuat pengaturan pendaftaran."
										: "Pengaturan pendaftaran belum dapat dimuat."}
						</p>
						{!unavailable && !denied && (
							<Button
								variant="outline"
								onClick={() => void configuration.refetch()}
							>
								Coba kembali
							</Button>
						)}
					</CardContent>
				</Card>
			)}
			{!loading && !unavailable && !denied && canShowDraft && (
				<form
					ref={form}
					noValidate
					aria-busy={save.isPending}
					className="space-y-4"
					onSubmit={async (event) => {
						event.preventDefault();
						if (lock.current) return;
						setSaved(false);
						const result = parseRegistrationDraft(
							canShowDraft,
							edit ? edit.base : confirmed,
							confirmed?.registrationCount,
						);
						setErrors(result.errors);
						if (!result.config) {
							requestAnimationFrame(() =>
								form.current
									?.querySelector<HTMLElement>('[aria-invalid="true"]')
									?.focus(),
							);
							return;
						}
						lock.current = true;
						try {
							const updated = await save.mutateAsync({
								eventId,
								registration: result.config,
							});
							if (
								!configurationMatchesScope(updated, eventId, departmentCode)
							) {
								await configuration.refetch();
								return;
							}
							await queryClient.cancelQueries({ queryKey: key, exact: true });
							queryClient.setQueryData(key, updated);
							setEdit(null);
							setSaved(true);
							void queryClient.invalidateQueries({
								queryKey: key,
								exact: true,
							});
							void queryClient.invalidateQueries({
								queryKey: api.activity.listManagedEvents.pathKey(),
							});
						} catch (error) {
							if (
								errorCode(error) === "CONFLICT" &&
								error instanceof Error &&
								error.message === "CAPACITY_BELOW_REGISTRATIONS"
							) {
								setErrors({ capacity: capacityBelowRegistrations });
								void configuration.refetch();
								requestAnimationFrame(() =>
									form.current
										?.querySelector<HTMLElement>('[aria-invalid="true"]')
										?.focus(),
								);
							}
						} finally {
							lock.current = false;
						}
					}}
				>
					{configuration.isFetching && (
						<div role="status">
							<span className="sr-only">Memperbarui data kapasitas…</span>
							<Skeleton className="h-36 w-full" />
						</div>
					)}
					{confirmed &&
						!configuration.isFetching &&
						!configuration.isError &&
						!configuration.isPaused && (
							<RegistrationCapacitySummary
								capacity={confirmed.capacity}
								registrationCount={confirmed.registrationCount}
								remainingCapacity={confirmed.remainingCapacity}
							/>
						)}
					{configuration.isError && (
						<p role="alert" className="text-muted-foreground text-sm">
							Data terbaru belum dapat dimuat. Isianmu dipertahankan.
						</p>
					)}
					<RegistrationFields
						draft={canShowDraft}
						errors={errors}
						disabled={save.isPending}
						onChange={(next) => {
							if (lock.current) return;
							setEdit({ draft: next, base: edit ? edit.base : confirmed });
							setErrors({});
							setSaved(false);
							if (save.isError) save.reset();
						}}
					/>
					{save.isError && !capacityConflict && (
						<p role="alert" className="text-destructive text-sm">
							Konfigurasi belum tersimpan. Coba kembali.
						</p>
					)}
					{saved && (
						<p role="status" className="text-sm">
							Konfigurasi pendaftaran tersimpan.
						</p>
					)}
					<Button
						type="submit"
						className="w-full sm:w-auto"
						disabled={save.isPending}
						loading={save.isPending}
					>
						Simpan konfigurasi
					</Button>
				</form>
			)}
			{!loading && !unavailable && !denied && canShowDraft && (
				<RegistrationSessions
					accountId={accountId}
					departmentCode={departmentCode}
					eventId={eventId}
				/>
			)}
		</section>
	);
}
