"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getPersonalTrpc, queryClient } from "@/utils/trpc";
import { RegistrationFields } from "./configuration-fields";
import {
	parseRegistrationDraft,
	type RegistrationDraft,
	type RegistrationErrors,
	registrationDraft,
} from "./configuration-model";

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
			className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-border px-4 font-semibold text-sm hover:bg-muted"
		>
			Pengaturan pendaftaran
		</Link>
	);
}

export function RegistrationSettings({
	eventId,
	accountId,
}: {
	eventId: string;
	accountId: string;
}) {
	const api = getPersonalTrpc(accountId);
	const input = { eventId };
	const key = api.activity.getConfiguration.queryKey(input);
	const configuration = useRegistrationConfiguration(eventId, accountId);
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
	const denied = isDenied(saveCode) || isDenied(readCode);
	const loading =
		!configuration.isFetchedAfterMount &&
		!configuration.isPaused &&
		!configuration.isError;
	const canShowDraft = configuration.isFetchedAfterMount && draft;
	return (
		<section className="resora-page min-w-0 space-y-5">
			<Link
				href="/events?view=registration"
				className="focus-ring inline-flex min-h-11 items-center rounded-md text-primary text-sm underline"
			>
				Kembali ke daftar pendaftaran
			</Link>
			<h1 className="font-bold text-2xl tracking-tight">
				Kelola pendaftaran event
			</h1>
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
						} catch {
							// Keep the unsaved edits available for retry.
						} finally {
							lock.current = false;
						}
					}}
				>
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
					{save.isError && (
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
		</section>
	);
}
