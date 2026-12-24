"use client";

import { ForbiddenView } from "@/components/forbidden-view";
import { ResoraShell } from "@/components/resora-shell";

export default function TidakBerhakPage() {
	return (
		<ResoraShell title="Tidak berhak">
			<ForbiddenView />
		</ResoraShell>
	);
}
