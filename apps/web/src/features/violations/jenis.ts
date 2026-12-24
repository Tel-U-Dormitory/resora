"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	Lock,
	Megaphone,
	Moon,
	Prohibit,
	ShieldWarning,
	WarningCircle,
} from "@phosphor-icons/react";
import type { ViolationType } from "@resora/api/modules/violations/violations.contracts";
import { entri } from "@/lib/entri";
import type { Keluaran } from "@/lib/tipe-api";

type Baris = Keluaran["violations"]["list"][number];

/** Laporan yang isinya boleh dibaca akun ini. */
export type Laporan = Omit<Baris, "isi"> & NonNullable<Baris["isi"]>;

export const JENIS: Record<ViolationType, { label: string; Ikon: Icon }> = {
	MEROKOK: { label: "Merokok", Ikon: Prohibit },
	MABUK: { label: "Mabuk", Ikon: WarningCircle },
	MENCURI: { label: "Mencuri", Ikon: Lock },
	PULANG_MALAM: { label: "Pulang malam", Ikon: Moon },
	GADUH: { label: "Gaduh", Ikon: Megaphone },
	LAINNYA: { label: "Lainnya", Ikon: ShieldWarning },
};

export const PILIHAN_JENIS = entri(JENIS).map(([value, j]) => ({
	value,
	...j,
}));
