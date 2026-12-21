import type { AppRouter } from "@resora/api/routers/index";
import { QueryCache, QueryClient } from "@tanstack/react-query";
import {
	createTRPCClient,
	httpBatchStreamLink,
	httpLink,
	splitLink,
	TRPCClientError,
} from "@trpc/client";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { clearPersistedQueries } from "./query-persistence";
import { getServerUrl } from "./server-url";

export const queryClient = new QueryClient({
	// Revisiting a page within this window renders from cache. Queries that must
	// stay authoritative keep their own `staleTime: 0`.
	defaultOptions: { queries: { staleTime: 30_000 } },
	queryCache: new QueryCache({
		onError: (error) => {
			// An ended session must not leave its data on the device.
			if (
				error instanceof TRPCClientError &&
				error.data?.code === "UNAUTHORIZED"
			)
				void clearPersistedQueries();
		},
	}),
});

/** Forget all fetched data, in memory and on the device (sign-in/out). */
export function clearClientCache() {
	queryClient.clear();
	void clearPersistedQueries();
}

const trpcUrl = `${getServerUrl(process.env.NEXT_PUBLIC_SERVER_URL)}/trpc`;

async function trpcFetch(url: RequestInfo | URL, options?: RequestInit) {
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
}

/**
 * Shell-wide queries that are slow and not needed to draw the page. Sent on
 * their own so they never share a batch with page data (a batched request
 * was measured holding `penilaian.myCapabilities` for 11 s).
 */
const UNBATCHED_PREFIXES = ["broadcast."] as const;

export const trpcClient = createTRPCClient<AppRouter>({
	links: [
		splitLink({
			condition: (op) =>
				op.type === "query" &&
				UNBATCHED_PREFIXES.some((prefix) => op.path.startsWith(prefix)),
			true: httpLink({ url: trpcUrl, fetch: trpcFetch }),
			// Each result is sent as soon as it is ready, not after the slowest one.
			false: httpBatchStreamLink({ url: trpcUrl, fetch: trpcFetch }),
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
