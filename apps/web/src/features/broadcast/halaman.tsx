"use client";

import type { BroadcastChannel } from "@resora/api/modules/broadcast/broadcast.contracts";
import { useParams } from "next/navigation";
import { useLebar } from "@/components/pola/dua-panel";
import { RouteGuard } from "@/components/route-guard";
import { Kabar } from "@/features/broadcast/kabar";
import { KANAL } from "@/features/broadcast/kanal";

export function HalamanKabar({ jenis }: { jenis: BroadcastChannel }) {
	const { id } = useParams();
	const lebar = useLebar();
	return (
		<RouteGuard
			title={KANAL[jenis].judul}
			trail={id ? [{ label: "Isi" }] : undefined}
			hideBottomNav={Boolean(id) && !lebar}
		>
			<Kabar jenis={jenis} />
		</RouteGuard>
	);
}
