"use client";

import { Card } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { ForbiddenView } from "@/components/forbidden-view";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import {
	EventWizard,
	formFromDetail,
	MetadataForm,
} from "@/features/events/public";
import { trpc } from "@/utils/trpc";

export default function UbahKegiatanPage() {
	const params = useParams<{ id: string }>();
	const eventId = params?.id ?? "";
	const { access } = useAccess();
	const detailQuery = useQuery({
		...trpc.attendance.detail.queryOptions({ eventId }),
		enabled: Boolean(eventId) && access.authenticated,
		retry: false,
	});
	const detail = detailQuery.data;
	const title = detail?.event.title ?? "Ubah kegiatan";

	let body: React.ReactNode;
	if (detailQuery.isLoading) {
		body = (
			<Card>
				<SkeletonRow />
				<SkeletonRow />
			</Card>
		);
	} else if (!detail) {
		body = (
			<EmptyState
				title="Kegiatan tidak ditemukan"
				description="Kegiatan tidak tersedia atau kamu tidak berhak membukanya."
			/>
		);
	} else if (!detail.canManage && !detail.administration) {
		body = <ForbiddenView />;
	} else if (detail.event.status === "DRAFT") {
		body = (
			<EventWizard
				scope={detail.hasSrAudience ? "internal" : "dt"}
				eventId={eventId}
				initialForm={formFromDetail(
					detail,
					detail.hasSrAudience ? "internal" : "dt",
				)}
				canDeleteServerDraft={Boolean(detail.administration?.canDeleteDraft)}
			/>
		);
	} else if (detail.event.status === "PUBLISHED" && detail.canManage) {
		body = (
			<div
				className="mx-auto flex w-full max-w-3xl flex-col gap-5"
				data-testid="screen-KGT-03"
			>
				<h1 className="rs-text-page-title text-[var(--rs-ink)]">
					Ubah kegiatan
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>
				<MetadataForm
					eventId={eventId}
					initialTitle={detail.event.title}
					initialDescription={detail.event.description ?? ""}
				/>
			</div>
		);
	} else {
		body = (
			<EmptyState
				title="Kegiatan tidak bisa diubah"
				description="Kegiatan yang sudah selesai atau diarsipkan tidak dapat diubah."
			/>
		);
	}

	return (
		<RouteGuard
			title={title}
			hideBottomNav
			trail={[
				{ label: title, href: `/kegiatan/${eventId}` },
				{ label: "Ubah" },
			]}
		>
			{body}
		</RouteGuard>
	);
}
