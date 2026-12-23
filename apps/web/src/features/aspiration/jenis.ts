"use client";

import {
	ChatCircleDots,
	ChatCircleText,
	Medal,
	WarningCircle,
} from "@phosphor-icons/react";

export const JENIS = {
	SARAN: { label: "Saran", Ikon: ChatCircleDots },
	KRITIK: { label: "Kritik", Ikon: ChatCircleText },
	APRESIASI: { label: "Apresiasi", Ikon: Medal },
	KELUHAN: { label: "Keluhan", Ikon: WarningCircle },
};
