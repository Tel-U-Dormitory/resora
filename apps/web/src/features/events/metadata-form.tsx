"use client";

import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";

/** Setelah terbit hanya judul dan deskripsi yang boleh diubah (attendance.editMetadata). */
export function MetadataForm({
	eventId,
	initialTitle,
	initialDescription,
}: {
	eventId: string;
	initialTitle: string;
	initialDescription: string;
}) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [title, setTitle] = React.useState(initialTitle);
	const [description, setDescription] = React.useState(initialDescription);
	const [titleError, setTitleError] = React.useState<string | undefined>();
	const [general, setGeneral] = React.useState<string | null>(null);
	const mutation = useMutation(trpc.attendance.editMetadata.mutationOptions());

	async function submit(e: React.FormEvent) {
		e.preventDefault();
		setGeneral(null);
		if (!title.trim()) {
			setTitleError("Judul kegiatan wajib diisi.");
			return;
		}
		try {
			await mutation.mutateAsync({
				eventId,
				title: title.trim(),
				description: description.trim(),
			});
			void queryClient.invalidateQueries();
			notify.success("Judul dan deskripsi diperbarui.");
			router.push(`/kegiatan/${eventId}` as Route);
		} catch {
			setGeneral("Gagal menyimpan. Periksa isian lalu coba lagi.");
		}
	}

	return (
		<Card
			as="section"
			aria-label="Ubah judul dan deskripsi"
			data-testid="metadata-form"
		>
			<form onSubmit={submit} className="flex flex-col gap-4">
				<p className="rs-text-support text-[var(--rs-ink-muted)]">
					Kegiatan sudah terbit. Jadwal, lokasi, peserta, dan pengaturan QR
					terkunci; hanya judul dan deskripsi yang bisa diubah.
				</p>
				{general && (
					<p
						role="alert"
						className="rs-text-support rounded-rs-md bg-[var(--rs-danger-bg)] px-3 py-2.5 text-[var(--rs-danger-ink)]"
					>
						{general}
					</p>
				)}
				<TextField
					label="Judul kegiatan"
					required
					value={title}
					maxLength={200}
					error={titleError}
					onChange={(e) => {
						setTitle(e.target.value);
						setTitleError(undefined);
					}}
				/>
				<TextAreaField
					label="Deskripsi"
					value={description}
					onChange={(e) => setDescription(e.target.value)}
				/>
				<div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
					<Button
						type="button"
						variant="secondary"
						onClick={() => router.push(`/kegiatan/${eventId}` as Route)}
					>
						Batal
					</Button>
					<Button type="submit" variant="primary" loading={mutation.isPending}>
						Simpan
					</Button>
				</div>
			</form>
		</Card>
	);
}
