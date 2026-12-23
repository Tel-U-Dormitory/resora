"use client";

import {
	Lock,
	Megaphone,
	Moon,
	Prohibit,
	ShieldWarning,
	WarningCircle,
} from "@phosphor-icons/react";

export const JENIS = {
	MEROKOK: { label: "Merokok", Ikon: Prohibit },
	MABUK: { label: "Mabuk", Ikon: WarningCircle },
	MENCURI: { label: "Mencuri", Ikon: Lock },
	PULANG_MALAM: { label: "Pulang malam", Ikon: Moon },
	GADUH: { label: "Gaduh", Ikon: Megaphone },
	LAINNYA: { label: "Lainnya", Ikon: ShieldWarning },
};

export const PILIHAN_JENIS = Object.entries(JENIS).map(([value, j]) => ({
	value,
	...j,
}));
