"use client";

import * as React from "react";
import { HalamanLapor } from "@/components/pola/lapor";
import { CommitteeList } from "@/features/committee/public";

export function HalamanKepanitiaan() {
	const [nama, setNama] = React.useState<string>();
	return (
		<HalamanLapor title="Kepanitiaan" nama={nama}>
			<CommitteeList onLoadedName={setNama} />
		</HalamanLapor>
	);
}
