"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronRight, ClipboardList } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";

import { trpc } from "@/utils/trpc";

const jakartaDay = new Intl.DateTimeFormat("en-CA", {
	timeZone: "Asia/Jakarta",
});
const jakartaTime = new Intl.DateTimeFormat("id-ID", {
	timeZone: "Asia/Jakarta",
	hour: "2-digit",
	minute: "2-digit",
});

/**
 * "Perlu tindakan Anda": read-only shortcuts built from existing queries.
 * `forms` is only for SR respondents; the backend enforces access either way.
 * Event rows do not claim a scan status because the list does not carry one.
 */
export function DashboardActions({ forms }: { forms: boolean }) {
	const openForms = useQuery({
		...trpc.penilaian.forms.myOpenForms.queryOptions(),
		enabled: forms,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const events = useQuery({
		...trpc.attendance.list.queryOptions({ visibility: "NON_ARCHIVED" }),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const today = jakartaDay.format(new Date());
	const items = [
		...(openForms.data ?? [])
			.filter((form) => form.doneCount < form.targetCount)
			.map((form) => ({
				key: `form-${form.id}`,
				href: "/penilaian/isi",
				Icon: ClipboardList,
				title: form.title,
				detail: `Penilaian · ${form.targetCount - form.doneCount} SR belum dinilai`,
			})),
		...(events.data?.events ?? [])
			.filter(
				(event) =>
					event.status === "PUBLISHED" &&
					event.visibility === "VISIBLE" &&
					jakartaDay.format(new Date(event.startsAt)) <= today &&
					jakartaDay.format(new Date(event.endsAt)) >= today,
			)
			.map((event) => ({
				key: `event-${event.id}`,
				href: `/events/${event.id}`,
				Icon: CalendarDays,
				title: event.title,
				detail: `Kegiatan hari ini · mulai ${jakartaTime.format(new Date(event.startsAt))} WIB`,
			})),
	];
	const loading = events.isLoading || (forms && openForms.isLoading);
	const failed = events.isError || (forms && openForms.isError);

	return (
		<Card className="resora-mm-card resora-dashboard-actions min-w-0">
			<CardContent className="resora-mm-card-body">
				<div className="resora-mm-card-head">
					<h2 className="resora-mm-card-title">Perlu tindakan Anda</h2>
				</div>
				{items.length > 0 && (
					<ul className="grid grid-cols-1 gap-2">
						{items.map(({ key, href, Icon, title, detail }) => (
							<li key={key}>
								<Link
									href={href as Route}
									className="focus-ring flex min-h-14 items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-primary-tint"
								>
									<span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-tint text-foreground">
										<Icon className="size-5" aria-hidden="true" />
									</span>
									<span className="min-w-0 flex-1">
										<span className="block truncate font-semibold text-foreground">
											{title}
										</span>
										<span className="block font-normal text-caption text-muted-foreground">
											{detail}
										</span>
									</span>
									<ChevronRight
										className="size-4 shrink-0 text-muted-foreground"
										aria-hidden="true"
									/>
								</Link>
							</li>
						))}
					</ul>
				)}
				{loading && (
					<p role="status" className="text-muted-foreground">
						Memuat tindakan…
					</p>
				)}
				{failed && (
					<p role="alert" className="text-muted-foreground">
						Sebagian data tindakan gagal dimuat. Muat ulang halaman untuk
						mencoba lagi.
					</p>
				)}
				{!loading && !failed && items.length === 0 && (
					<p className="text-muted-foreground">
						Tidak ada tindakan tertunda saat ini.
					</p>
				)}
			</CardContent>
		</Card>
	);
}
