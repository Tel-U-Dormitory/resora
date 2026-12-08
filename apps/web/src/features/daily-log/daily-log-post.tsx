"use client";

import type { AppRouter } from "@resora/api/routers/index";
import type { inferRouterOutputs } from "@trpc/server";
import {
	Building2,
	CalendarDays,
	ImageOff,
	Lock,
	MapPin,
	Megaphone,
	MessageCircle,
	PencilLine,
	UsersRound,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { StatusDot } from "@/components/native/list";
import {
	activityShortLabel,
	activityTone,
	avatarTone,
	DAILY_LOG_REVIEW_LABELS,
	formatActivityDate,
	initials,
	relativeTime,
	reviewTone,
} from "./daily-log-ui";

export type DailyLogItem =
	inferRouterOutputs<AppRouter>["dailyLog"]["feed"]["items"][number];

export function Avatar({
	name,
	userId,
	size,
}: {
	name: string;
	userId: string;
	size?: "sm" | "lg";
}) {
	return (
		<span
			className="bal-avatar"
			data-size={size}
			data-tone={avatarTone(userId)}
			aria-hidden="true"
		>
			{initials(name)}
		</span>
	);
}

const contextIcon = {
	GEDUNG: <Building2 aria-hidden="true" />,
	DEPARTEMEN: <UsersRound aria-hidden="true" />,
	KEGIATAN: <CalendarDays aria-hidden="true" />,
};

export function ContextLink({ item }: { item: DailyLogItem }) {
	const body = (
		<>
			{contextIcon[item.context.type]}
			<span>{item.context.label}</span>
		</>
	);
	// Buildings have their own history page (FR-LOG-011).
	if (item.context.type === "GEDUNG" && item.context.buildingId)
		return (
			<Link
				className="bal-context"
				href={`/berita-acara/gedung/${item.context.buildingId}` as Route}
			>
				{body}
			</Link>
		);
	return <span className="bal-context">{body}</span>;
}

export function MediaGrid({ media }: { media: DailyLogItem["media"] }) {
	if (!media.length) return null;
	return (
		<div className="bal-media" data-count={media.length}>
			{media.map((item, index) =>
				item.url ? (
					// Signed private URLs expire quickly; next/image would cache them.
					// biome-ignore lint/performance/noImgElement: short-lived signed URL
					<img
						key={item.id}
						src={item.url}
						alt={`Foto dokumentasi ${index + 1}`}
						loading="lazy"
						decoding="async"
					/>
				) : (
					<span key={item.id} className="bal-media-missing">
						<ImageOff size={20} aria-label="Foto tidak dapat dimuat" />
					</span>
				),
			)}
		</div>
	);
}

export function PostBadges({ item }: { item: DailyLogItem }) {
	return (
		<div className="bal-badges">
			<span className="bal-badge" data-tone={activityTone[item.activityType]}>
				{activityShortLabel[item.activityType]}
			</span>
			{item.status === "DRAFT" && (
				<span className="bal-badge" data-tone="warning">
					<PencilLine aria-hidden="true" />
					Draf
				</span>
			)}
			{item.isRestricted && (
				<span className="bal-badge" data-tone="danger">
					<Lock aria-hidden="true" />
					Terbatas
				</span>
			)}
			{item.publicationCandidate && (
				<span className="bal-badge" data-tone="accent">
					<Megaphone aria-hidden="true" />
					Layak publikasi
				</span>
			)}
		</div>
	);
}

/**
 * One report as a social post (X/Instagram style). The whole card opens the
 * detail; the context and author links stay independently focusable.
 */
export function DailyLogPost({
	item,
	expanded = false,
	onAuthor,
	footer,
}: {
	item: DailyLogItem;
	expanded?: boolean;
	onAuthor?: (author: DailyLogItem["author"]) => void;
	footer?: ReactNode;
}) {
	const href = `/berita-acara/${item.id}` as Route;
	const when = item.submittedAt ?? item.createdAt;
	return (
		<article
			className="bal-post"
			data-link={expanded ? undefined : ""}
			aria-labelledby={`log-${item.id}-summary`}
		>
			{!expanded && (
				<Link
					href={href}
					className="bal-post-link"
					aria-label={`Buka laporan: ${item.summary}`}
				/>
			)}
			<Avatar name={item.author.name} userId={item.author.userId} />
			<div className="min-w-0">
				<div className="bal-head">
					{onAuthor ? (
						<button
							type="button"
							className="bal-name text-left hover:underline"
							onClick={() => onAuthor(item.author)}
							aria-label={`Lihat laporan oleh ${item.author.name}`}
						>
							{item.author.name}
						</button>
					) : (
						<span className="bal-name">{item.author.name}</span>
					)}
					<span className="bal-handle">
						· {item.author.departmentCode} ·{" "}
						<time dateTime={new Date(when).toISOString()}>
							{relativeTime(when)}
						</time>
						{item.correctedAt ? " · disunting" : ""}
					</span>
				</div>
				<ContextLink item={item} />
				<PostBadges item={item} />
				<p id={`log-${item.id}-summary`} className="bal-summary">
					{item.summary}
				</p>
				{item.body && (
					<p className="bal-body" data-clamp={expanded ? undefined : ""}>
						{item.body}
					</p>
				)}
				{expanded ? (
					item.media.length > 0 && (
						<div className="bal-media-stack">
							{item.media.map((media, index) =>
								media.url ? (
									// biome-ignore lint/performance/noImgElement: short-lived signed URL
									<img
										key={media.id}
										src={media.url}
										width={media.width}
										height={media.height}
										alt={`Foto dokumentasi ${index + 1}`}
										loading="lazy"
									/>
								) : null,
							)}
						</div>
					)
				) : (
					<MediaGrid media={item.media} />
				)}
				<div className="bal-meta">
					<span>
						<MapPin aria-hidden="true" />
						{item.location}
					</span>
					<span>
						<CalendarDays aria-hidden="true" />
						{formatActivityDate(item.activityDate)}
					</span>
				</div>
				{footer ?? (
					<div className="bal-actions">
						{item.reviewStatus ? (
							<StatusDot tone={reviewTone[item.reviewStatus]}>
								{DAILY_LOG_REVIEW_LABELS[item.reviewStatus]}
							</StatusDot>
						) : (
							<span className="pl-2">Belum dikirim</span>
						)}
						{item.noteCount !== null && item.status === "SUBMITTED" && (
							<span
								className="bal-action"
								role="img"
								aria-label={`${item.noteCount} catatan tindak lanjut`}
							>
								<MessageCircle aria-hidden="true" />
								<span aria-hidden="true">{item.noteCount}</span>
							</span>
						)}
					</div>
				)}
			</div>
		</article>
	);
}

/** Skeleton shaped like posts (no shimmer animation). */
export function PostSkeleton({ count = 3 }: { count?: number }) {
	return (
		<div className="bal-feed" role="status" aria-live="polite">
			<span className="sr-only">Memuat berita acara…</span>
			{Array.from({ length: count }, (_, index) => (
				<div key={index} className="bal-post" aria-hidden="true">
					<span className="n-skel n-skel-circle size-11" />
					<span className="grid gap-2 pt-1">
						<span className="n-skel n-skel-line" />
						<span className="n-skel n-skel-line n-skel-short" />
						<span className="n-skel h-28 w-full rounded-2xl" />
					</span>
				</div>
			))}
		</div>
	);
}
