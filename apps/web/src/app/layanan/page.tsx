"use client";

import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { ListRow } from "@resora/ui/components/list-row";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { NavIcon } from "@/components/nav-icon";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { getServiceHubGroups } from "@/lib/rbac";

const HUB_DESCRIPTIONS: Record<string, string> = {
	"/penilaian": "Tugas menilai, nilai saya, dan rekap SR",
	"/pengumuman": "Pesan dan pengumuman aktif asrama",
	"/berita-acara": "Catatan harian kegiatan pendampingan asrama",
	"/pelanggaran": "Laporan pelanggaran tata tertib penghuni",
	"/aspirasi": "Masukan anonim penghuni dan tindak lanjut",
	"/penilaian?tab=kelola": "Formulir, poin kehadiran SR, periode, dan kunci",
	"/penilaian/formulir": "Buat, terbitkan, dan pantau formulir penilaian",
	"/kelola/kepanitiaan": "Daftar panitia, divisi, dan jabatan",
	"/dt": "Data anggota dan penugasan Dorm Team",
	"/cms": "Kelola konten dan informasi website asrama",
	"/admin/akun": "Kelola akun, periode menjabat, dan hak akses",
};

export default function LayananPage() {
	const router = useRouter();
	const { access } = useAccess();
	const groups = getServiceHubGroups(access);

	return (
		<RouteGuard title="Layanan">
			<div className="flex flex-col gap-5 pb-4">
				<h1 className="rs-text-page-title text-[var(--rs-ink)]">
					Layanan
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>

				<div className="grid gap-4 md:grid-cols-2">
					{groups.map((group) => (
						<Card key={group.id}>
							<CardHeader eyebrow={group.title} />
							<CardBody className="gap-0">
								{group.items.map((item) => (
									<ListRow
										key={item.id}
										leading={<NavIcon name={item.icon} size={20} />}
										title={item.label}
										meta={HUB_DESCRIPTIONS[item.href]}
										showChevron
										onPress={() => router.push(item.href as Route)}
									/>
								))}
							</CardBody>
						</Card>
					))}
				</div>
			</div>
		</RouteGuard>
	);
}
