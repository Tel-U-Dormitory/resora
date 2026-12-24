"use client";

import * as React from "react";
import { HalamanLapor } from "@/components/pola/lapor";
import { AccountAdminPage } from "@/features/accounts/public";

export function HalamanAkun() {
	const [nama, setNama] = React.useState<string>();
	return (
		<HalamanLapor title="Administrasi akun" nama={nama}>
			<AccountAdminPage onNama={setNama} />
		</HalamanLapor>
	);
}
