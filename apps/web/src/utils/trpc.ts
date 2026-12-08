import type { AppRouter } from "@resora/api/routers/index";
import { QueryCache, QueryClient } from "@tanstack/react-query";
import {
	createTRPCClient,
	httpBatchStreamLink,
	TRPCClientError,
} from "@trpc/client";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { toast } from "sonner";
import { clearPersistedQueries } from "./query-persistence";
import { queryErrorMessage } from "./request-error";
import { getServerUrl } from "./server-url";

export const queryClient = new QueryClient({
	// Revisiting a page within this window renders from cache. Queries that must
	// stay authoritative keep their own `staleTime: 0`.
	defaultOptions: { queries: { staleTime: 30_000 } },
	queryCache: new QueryCache({
		onError: (error, query) => {
			// An ended session must not leave its data on the device.
			if (
				error instanceof TRPCClientError &&
				error.data?.code === "UNAUTHORIZED"
			)
				void clearPersistedQueries();
			if (query.meta?.errorHandledLocally === true) return;
			toast.error(queryErrorMessage(error), {
				action: {
					label: "Coba kembali",
					onClick: () => {
						query.invalidate();
					},
				},
			});
		},
	}),
});

/** Forget all fetched data, in memory and on the device (sign-in/out). */
export function clearClientCache() {
	queryClient.clear();
	void clearPersistedQueries();
}

export const trpcClient = createTRPCClient<AppRouter>({
	links: [
		// Each result is sent as soon as it is ready, not after the slowest one.
		httpBatchStreamLink({
			url: `${getServerUrl(process.env.NEXT_PUBLIC_SERVER_URL)}/trpc`,
			async fetch(url, options) {
				const response = await fetch(url, {
					...options,
					credentials: "include",
				});
				// Mutations are POST: cached pages that are not on screen must refetch.
				if (options?.method === "POST")
					void queryClient.invalidateQueries({
						predicate: (query) => query.getObserversCount() === 0,
						refetchType: "none",
					});
				return response;
			},
		}),
	],
});

export const trpc = createTRPCOptionsProxy<AppRouter>({
	client: trpcClient,
	queryClient,
});

// Personal responses share the client, but never another account's cache entry.
export function getPersonalTrpc(userId: string) {
	return createTRPCOptionsProxy<AppRouter, { keyPrefix: true }>({
		client: trpcClient,
		queryClient,
		keyPrefix: `personal:${userId}:v1`,
	});
}

export const attendanceQueryKeys = {
	all: trpc.attendance.pathKey(),
	preview: trpc.attendance.preview.pathKey(),
	qr: trpc.attendance.qr.pathKey(),
};
