"use client";

import {
	ActionMenu,
	type ActionMenuItem,
} from "@resora/ui/components/action-menu";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import * as React from "react";
import { createPortal } from "react-dom";
import { useLebar } from "@/components/pola/dua-panel";

export interface AksiIsi {
	label: string;
	icon?: React.ReactNode;
	onClick: () => void;
	utama?: boolean;
	tone?: ActionMenuItem["tone"];
	diMenu?: boolean;
	disabled?: boolean;
	/** Penanda tombolnya, misalnya sasaran coach mark. */
	testId?: string;
}

/** Butir yang tidak berlaku cukup ditulis `syarat && {...}`. */
export type DaftarAksiIsi = readonly (
	| AksiIsi
	| false
	| null
	| undefined
	| ""
	| 0
)[];

interface PropsIsiModul {
	status?: React.ReactNode;
	judul: React.ReactNode;
	gambar?: React.ReactNode;
	meta?: React.ReactNode;
	aksi?: DaftarAksiIsi;
	children?: React.ReactNode;
	testId?: string;
}

/**
 * Isi satu data. aksi: [{ label, icon, onClick, utama, tone }], yang terpenting lebih dulu.
 * Di HP aksi menempel di bawah layar; dua yang pertama jadi tombol, sisanya masuk menu.
 * diMenu: selalu di menu, untuk aksi jarang atau berlabel panjang.
 */
export function IsiModul({
	status,
	judul,
	gambar,
	meta,
	aksi: semuaAksi = [],
	children,
	testId,
}: PropsIsiModul) {
	const lebar = useLebar();
	const aksi = semuaAksi.filter((a): a is AksiIsi => Boolean(a));
	const tombol = aksi.filter((a) => !a.diMenu).slice(0, 2);
	const sisa = aksi.filter((a) => !tombol.includes(a));
	const deret = aksi.length > 0 && (
		<>
			{tombol.map((a) => (
				<Button
					key={a.label}
					data-testid={a.testId}
					variant={a.utama ? "primary" : "secondary"}
					size={lebar ? "sm" : "md"}
					leadingIcon={a.icon}
					onClick={a.onClick}
				>
					{a.label}
				</Button>
			))}
			{sisa.length > 0 && (
				<ActionMenu
					label="Aksi lain"
					items={sisa.map((a) => ({ ...a, onSelect: a.onClick }))}
				/>
			)}
		</>
	);
	return (
		<Card as="article" className="k-isi" data-testid={testId}>
			<header className="k-isi-kepala">
				<div className="k-isi-atas">
					<div className="rs-text-meta min-w-0">{status}</div>
					{lebar && deret && <div className="k-isi-aksi">{deret}</div>}
				</div>
				{gambar}
				{React.createElement(
					lebar ? "h2" : "h1",
					{ tabIndex: -1, className: "k-isi-judul k-isi-judul-utama" },
					judul,
				)}
				{meta && (
					<p className="rs-text-meta text-[var(--rs-ink-muted)]">{meta}</p>
				)}
			</header>
			{children}
			{!lebar &&
				deret &&
				createPortal(
					// biome-ignore lint/a11y/useSemanticElements: elemen bawaan membawa gaya dan perilaku lain; tampilan harus sama dengan desain
					<div className="k-bilah-aksi k-lapis" role="group" aria-label="Aksi">
						{deret}
					</div>,
					document.body,
				)}
		</Card>
	);
}
