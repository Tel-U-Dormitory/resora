"use client";

import { Check, Copy } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Dialog } from "@resora/ui/components/dialog";
import * as React from "react";

export type Credential = { name: string; nim?: string; password: string };

/** Kata sandi sementara hanya tampil sekali; server tidak menyimpannya. */
export function CredentialDialog({
	credential,
	onClose,
}: {
	credential: Credential | null;
	onClose: () => void;
}) {
	const [copied, setCopied] = React.useState(false);
	return (
		<Dialog
			open={credential !== null}
			onOpenChange={(open) => !open && onClose()}
			tag="Kata sandi sementara"
			title={credential ? `Akun ${credential.name}` : "Akun"}
			description="Salin dan berikan ke pemilik akun lewat jalur aman. Kata sandi ini tidak akan tampil lagi, dan wajib diganti saat masuk pertama."
			cancelLabel="Tutup"
			confirmLabel="Sudah saya salin"
			onConfirm={onClose}
		>
			{credential && (
				<div className="grid gap-2" data-testid="credential-box">
					{credential.nim && (
						<span className="rs-text-meta text-[var(--rs-ink-muted)]">
							NIM {credential.nim}
						</span>
					)}
					<output className="rs-text-item rs-tabular break-all rounded-rs-md bg-[var(--rs-surface-2)] px-3 py-2.5 text-[var(--rs-ink)]">
						{credential.password}
					</output>
					<Button
						variant="secondary"
						leadingIcon={copied ? <Check size={18} /> : <Copy size={18} />}
						onClick={() =>
							void navigator.clipboard
								?.writeText(credential.password)
								.then(() => setCopied(true))
						}
					>
						{copied ? "Tersalin" : "Salin kata sandi"}
					</Button>
				</div>
			)}
		</Dialog>
	);
}
