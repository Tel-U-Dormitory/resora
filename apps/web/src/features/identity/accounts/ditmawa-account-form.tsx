"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Page, PageBanner } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { queryErrorMessage } from "@/utils/request-error";
import { trpcClient } from "@/utils/trpc";

type Credentials = Awaited<
	ReturnType<typeof trpcClient.identity.createDitmawaAccount.mutate>
>;

const errors: Record<string, string> = {
	NIM_EXISTS: "Username sudah digunakan.",
	EMAIL_EXISTS: "Email sudah digunakan.",
	NIM_OR_EMAIL_EXISTS: "Username atau email sudah digunakan.",
};

export default function DitmawaAccountForm() {
	const submitting = useRef(false);
	const [pending, setPending] = useState(false);
	const [copyStatus, setCopyStatus] = useState("");
	const [credentials, setCredentials] = useState<Credentials | null>(null);
	const [values, setValues] = useState({ name: "", username: "", email: "" });

	return (
		<Page
			title="Akun Ditmawa"
			subtitle="Akun pengawas institusi, hanya baca"
			back="/admin/users"
			className="resora-administration mx-auto w-full max-w-3xl"
		>
			<PageBanner tone="info">
				Password awal dihasilkan otomatis dan wajib diganti saat login pertama.
			</PageBanner>
			{credentials ? (
				<Card>
					<CardHeader>
						<h2 className="text-title">Akun Ditmawa berhasil dibuat</h2>
					</CardHeader>
					<CardContent className="space-y-5">
						<dl className="grid gap-4 sm:grid-cols-2">
							<div>
								<dt className="text-body text-muted-foreground">Nama</dt>
								<dd className="font-medium">{credentials.name}</dd>
							</div>
							<div>
								<dt className="text-body text-muted-foreground">Username</dt>
								<dd className="font-medium">{credentials.username}</dd>
							</div>
						</dl>
						<div className="space-y-2 rounded-lg border border-border bg-muted/40 p-4">
							<Label htmlFor="ditmawa-initial-password">
								Password sementara
							</Label>
							<Input
								id="ditmawa-initial-password"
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
			) : (
				<Card>
					<CardContent>
						<form
							method="post"
							className="space-y-5"
							onSubmit={async (event) => {
								event.preventDefault();
								if (submitting.current) return;
								submitting.current = true;
								setPending(true);
								try {
									// Direct client call: the plaintext password never enters a query cache.
									const result =
										await trpcClient.identity.createDitmawaAccount.mutate(
											values,
										);
									setCredentials(result);
									setValues({ name: "", username: "", email: "" });
								} catch (failure) {
									const message =
										failure instanceof Error ? failure.message : "";
									toast.error(
										errors[message] ??
											(message === "ACCOUNT_CREATE_OUTCOME_UNCONFIRMED"
												? "Hasil pembuatan akun belum dapat dipastikan. Periksa sebelum mencoba kembali."
												: queryErrorMessage(failure)),
									);
								} finally {
									submitting.current = false;
									setPending(false);
								}
							}}
						>
							<div className="space-y-2">
								<Label htmlFor="ditmawa-name">Nama lengkap</Label>
								<Input
									id="ditmawa-name"
									required
									maxLength={200}
									disabled={pending}
									value={values.name}
									onChange={(e) =>
										setValues({ ...values, name: e.target.value })
									}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="ditmawa-username">Username</Label>
								<Input
									id="ditmawa-username"
									required
									minLength={3}
									maxLength={30}
									pattern="[a-zA-Z0-9_.]+"
									autoComplete="off"
									disabled={pending}
									value={values.username}
									onChange={(e) =>
										setValues({ ...values, username: e.target.value })
									}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="ditmawa-email">Email</Label>
								<Input
									id="ditmawa-email"
									type="email"
									required
									autoComplete="off"
									disabled={pending}
									value={values.email}
									onChange={(e) =>
										setValues({ ...values, email: e.target.value })
									}
								/>
							</div>
							<Button
								type="submit"
								size="lg"
								className="w-full sm:w-auto"
								loading={pending}
								disabled={pending}
							>
								Buat akun Ditmawa
							</Button>
						</form>
					</CardContent>
				</Card>
			)}
		</Page>
	);
}
