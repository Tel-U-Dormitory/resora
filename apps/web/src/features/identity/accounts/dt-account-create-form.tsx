"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { queryErrorMessage } from "@/utils/request-error";
import { queryClient, trpc, trpcClient } from "@/utils/trpc";

type Credentials = Awaited<
	ReturnType<typeof trpcClient.dt.adminCreateAccount.mutate>
>;

const errors: Record<string, string> = {
	DT_NIM_EXISTS:
		"NIM sudah terdaftar. Untuk DT lama, daftarkan ulang melalui Kelola keanggotaan DT.",
	DT_EMAIL_EXISTS: "Email sudah digunakan akun lain.",
	DT_NIM_OR_EMAIL_EXISTS: "NIM atau email sudah digunakan.",
	DT_BUILDING_REQUIRED: "Pilih gedung tugas.",
	DT_INVALID_BUILDING:
		"Gedung tidak valid atau sudah nonaktif. Muat ulang halaman.",
};

const emptyValues = {
	name: "",
	nim: "",
	email: "",
	periodName: "",
	buildingId: "",
	workProgram: "",
	startsOn: "",
	endsOn: "",
};

export default function DtAccountCreateForm() {
	const submitting = useRef(false);
	const [pending, setPending] = useState(false);
	const [copyStatus, setCopyStatus] = useState("");
	const [credentials, setCredentials] = useState<Credentials | null>(null);
	const [values, setValues] = useState(emptyValues);
	const references = useQuery({
		...trpc.dt.references.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const set = (key: keyof typeof emptyValues) => (value: string) =>
		setValues((current) => ({ ...current, [key]: value }));

	return (
		<>
			{credentials ? (
				<Card>
					<CardHeader>
						<h2 className="text-title">Akun DT berhasil dibuat</h2>
					</CardHeader>
					<CardContent className="space-y-5">
						<dl className="grid gap-4 sm:grid-cols-2">
							<div>
								<dt className="text-body text-muted-foreground">Nama</dt>
								<dd className="font-medium">{credentials.name}</dd>
							</div>
							<div>
								<dt className="text-body text-muted-foreground">NIM</dt>
								<dd className="font-medium">{credentials.nim}</dd>
							</div>
							<div className="sm:col-span-2">
								<dt className="text-body text-muted-foreground">Email</dt>
								<dd className="break-all font-medium">{credentials.email}</dd>
							</div>
						</dl>
						<div className="space-y-2 rounded-lg border border-border bg-muted/40 p-4">
							<Label htmlFor="dt-initial-password">Password sementara</Label>
							<Input
								id="dt-initial-password"
								value={credentials.temporaryPassword}
								readOnly
								autoComplete="off"
								spellCheck={false}
								className="font-mono"
							/>
							<Button
								variant="outline"
								onClick={async () => {
									try {
										await navigator.clipboard.writeText(
											credentials.temporaryPassword,
										);
										setCopyStatus("Password disalin. Berikan secara privat.");
									} catch {
										setCopyStatus("Tidak dapat menyalin. Salin secara manual.");
									}
								}}
							>
								Salin password
							</Button>
							<p role="status" className="text-body text-muted-foreground">
								{copyStatus}
							</p>
						</div>
						<p className="text-body text-muted-foreground">
							Password hanya ditampilkan di layar ini. Simpan dan berikan secara
							privat sebelum meninggalkan halaman.
						</p>
						<Button
							onClick={() => {
								setCredentials(null);
								setCopyStatus("");
							}}
						>
							Selesai
						</Button>
					</CardContent>
				</Card>
			) : references.error ? (
				<Card>
					<CardContent className="space-y-4">
						<p role="alert" className="text-body text-destructive">
							{queryErrorMessage(references.error)}
						</p>
						<Button
							variant="outline"
							loading={references.isFetching}
							disabled={references.isFetching}
							onClick={() => void references.refetch()}
						>
							Coba kembali
						</Button>
					</CardContent>
				</Card>
			) : (
				<Card>
					<CardContent>
						<form
							method="post"
							className="space-y-5"
							onSubmit={async (event) => {
								event.preventDefault();
								if (submitting.current) return;
								if (values.endsOn < values.startsOn) {
									toast.error(
										"Tanggal berakhir harus sama dengan atau setelah tanggal mulai.",
									);
									return;
								}
								submitting.current = true;
								setPending(true);
								try {
									// Direct client call: plaintext password never enters a query cache.
									const result = await trpcClient.dt.adminCreateAccount.mutate({
										name: values.name,
										nim: values.nim,
										email: values.email,
										periodName: values.periodName,
										buildingId: values.buildingId,
										workProgram: values.workProgram.trim() || null,
										startsOn: values.startsOn,
										endsOn: values.endsOn,
									});
									setCredentials(result);
									setValues(emptyValues);
									void queryClient
										.invalidateQueries({ queryKey: trpc.dt.pathKey() })
										.catch(() => {});
								} catch (failure) {
									const message =
										failure instanceof Error ? failure.message : "";
									toast.error(
										errors[message] ??
											(message === "SUPERADMIN_REQUIRED" ||
											message === "PASSWORD_CHANGE_REQUIRED" ||
											message === "Authentication required"
												? queryErrorMessage(failure)
												: "Hasil pembuatan akun belum dapat dipastikan. Periksa daftar akun DT sebelum mencoba kembali."),
									);
								} finally {
									submitting.current = false;
									setPending(false);
								}
							}}
						>
							<div className="grid gap-5 sm:grid-cols-2">
								<div className="space-y-2 sm:col-span-2">
									<Label htmlFor="dt-new-name">Nama lengkap</Label>
									<Input
										id="dt-new-name"
										required
										maxLength={120}
										disabled={pending}
										value={values.name}
										onChange={(e) => set("name")(e.target.value)}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="dt-new-nim">NIM</Label>
									<Input
										id="dt-new-nim"
										required
										maxLength={64}
										pattern="\S+"
										title="NIM tidak boleh mengandung spasi."
										inputMode="numeric"
										disabled={pending}
										value={values.nim}
										onChange={(e) => set("nim")(e.target.value)}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="dt-new-email">Email</Label>
									<Input
										id="dt-new-email"
										type="email"
										required
										maxLength={255}
										disabled={pending}
										value={values.email}
										onChange={(e) => set("email")(e.target.value)}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="dt-new-period">Periode kepengurusan</Label>
									<Input
										id="dt-new-period"
										required
										maxLength={100}
										placeholder="Contoh: 2026/2027"
										disabled={pending}
										value={values.periodName}
										onChange={(e) => set("periodName")(e.target.value)}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="dt-new-building">Gedung tugas</Label>
									<Select
										id="dt-new-building"
										required
										disabled={pending || !references.data}
										value={values.buildingId}
										onChange={(e) => set("buildingId")(e.target.value)}
									>
										<option value="">
											{references.isPending ? "Memuat gedung…" : "Pilih gedung"}
										</option>
										{references.data?.buildings.map((b) => (
											<option key={b.id} value={b.id}>
												{b.name}
											</option>
										))}
									</Select>
								</div>
								<div className="space-y-2">
									<Label htmlFor="dt-new-start">Tanggal mulai</Label>
									<Input
										id="dt-new-start"
										type="date"
										required
										disabled={pending}
										value={values.startsOn}
										onChange={(e) => set("startsOn")(e.target.value)}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="dt-new-end">Tanggal berakhir</Label>
									<Input
										id="dt-new-end"
										type="date"
										required
										min={values.startsOn || undefined}
										disabled={pending}
										value={values.endsOn}
										onChange={(e) => set("endsOn")(e.target.value)}
									/>
								</div>
								<div className="space-y-2 sm:col-span-2">
									<Label htmlFor="dt-new-proker">
										Program kerja (opsional)
									</Label>
									<Input
										id="dt-new-proker"
										maxLength={200}
										disabled={pending}
										value={values.workProgram}
										onChange={(e) => set("workProgram")(e.target.value)}
									/>
								</div>
							</div>
							<Button type="submit" disabled={pending} loading={pending}>
								{pending ? "Membuat akun…" : "Buat akun DT"}
							</Button>
						</form>
					</CardContent>
				</Card>
			)}
		</>
	);
}
