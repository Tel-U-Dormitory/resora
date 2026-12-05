"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { NotebookPen, TriangleAlert } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { ListMessage, LoadMore } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpcClient } from "@/utils/trpc";
import {
	type DailyLogItem,
	DailyLogPost,
	PostSkeleton,
} from "./daily-log-post";
import { dailyLogErrorMessage } from "./daily-log-ui";

type FeedInput = Omit<
	Parameters<typeof trpcClient.dailyLog.feed.query>[0],
	"limit" | "offset"
>;

const PAGE_SIZE = 10;

/**
 * Infinite timeline of reports. Loads the next page automatically when the
 * sentinel scrolls into view; "Muat lagi" stays as a keyboard/AT fallback.
 */
export function DailyLogTimeline({
	input,
	onAuthor,
	empty,
	label,
}: {
	input: FeedInput;
	onAuthor?: (author: DailyLogItem["author"]) => void;
	empty: { title: string; description?: ReactNode; action?: ReactNode };
	label: string;
}) {
	const feed = useInfiniteQuery({
		queryKey: ["dailyLog", "feed", input],
		initialPageParam: 0,
		queryFn: ({ pageParam }) =>
			trpcClient.dailyLog.feed.query({
				...input,
				limit: PAGE_SIZE,
				offset: pageParam,
			}),
		getNextPageParam: (last, pages) => {
			const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
			return loaded < last.total ? loaded : undefined;
		},
		meta: { errorHandledLocally: true },
	});
	const sentinel = useRef<HTMLDivElement>(null);
	const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed;
	useEffect(() => {
		const node = sentinel.current;
		if (!node || !hasNextPage || typeof IntersectionObserver === "undefined")
			return;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
			},
			{ rootMargin: "600px 0px" },
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, [hasNextPage, isFetchingNextPage, fetchNextPage]);

	if (feed.isPending) return <PostSkeleton />;
	if (feed.isError)
		return (
			<ListMessage
				alert
				tone="danger"
				icon={<TriangleAlert aria-hidden="true" />}
				title="Berita acara tidak dapat dimuat"
				description={dailyLogErrorMessage(feed.error)}
				action={
					<Button variant="outline" onClick={() => void feed.refetch()}>
						Coba lagi
					</Button>
				}
			/>
		);
	const items = feed.data.pages.flatMap((page) => page.items);
	if (!items.length)
		return (
			<ListMessage
				icon={<NotebookPen aria-hidden="true" />}
				title={empty.title}
				description={empty.description}
				action={empty.action}
			/>
		);
	const total = feed.data.pages[0]?.total ?? items.length;
	return (
		<section aria-label={label} className="grid gap-3">
			<p className="sr-only" aria-live="polite">
				{`${items.length} dari ${total} laporan ditampilkan`}
			</p>
			<div className="bal-feed" aria-busy={feed.isFetching || undefined}>
				{items.map((item) => (
					<DailyLogPost key={item.id} item={item} onAuthor={onAuthor} />
				))}
			</div>
			<div ref={sentinel} aria-hidden="true" />
			{hasNextPage ? (
				<LoadMore
					loading={isFetchingNextPage}
					onClick={() => void fetchNextPage()}
				/>
			) : (
				items.length > 3 && (
					<p className="py-2 text-center font-normal text-caption text-text-secondary">
						Semua laporan sudah ditampilkan.
					</p>
				)
			)}
		</section>
	);
}
