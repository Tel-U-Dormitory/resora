"use client";

import type { Icon } from "@phosphor-icons/react";
import {
	ChatCircleDots,
	ChatCircleText,
	Medal,
	WarningCircle,
} from "@phosphor-icons/react";
import type { AspirationCategory } from "@resora/api/modules/aspiration/aspiration.contracts";
import { entri } from "@/lib/entri";

export const JENIS: Record<AspirationCategory, { label: string; Ikon: Icon }> =
	{
		SARAN: { label: "Saran", Ikon: ChatCircleDots },
		KRITIK: { label: "Kritik", Ikon: ChatCircleText },
		APRESIASI: { label: "Apresiasi", Ikon: Medal },
		KELUHAN: { label: "Keluhan", Ikon: WarningCircle },
	};

export const PILIHAN_JENIS = entri(JENIS).map(([value, j]) => ({
	value,
	...j,
}));
