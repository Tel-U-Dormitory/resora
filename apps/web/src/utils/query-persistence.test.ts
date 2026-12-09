import { describe, expect, test } from "bun:test";
import { dehydrate, QueryClient } from "@tanstack/react-query";
import {
	isUsableSnapshot,
	PERSIST_MAX_AGE_MS,
	type QuerySnapshot,
	queryPath,
	shouldPersistQuery,
} from "./query-persistence";

describe("device query cache", () => {
	test("reads the procedure path of plain and personal tRPC keys", () => {
		expect(queryPath([["broadcast", "list"], { type: "query" }])).toBe(
			"broadcast.list",
		);
		expect(
			queryPath([
				["personal:u1:v1"],
				["identity", "profile"],
				{ type: "query" },
			]),
		).toBe("identity.profile");
		expect(queryPath(["not-trpc"])).toBeNull();
	});

	test("keeps only allowlisted, successful queries", async () => {
		const client = new QueryClient();
		client.setQueryData([["broadcast", "list"], { type: "query" }], [1]);
		client.setQueryData([["violations", "list"], { type: "query" }], [2]);
		client.setQueryData(
			[["personal:u1:v1"], ["identity", "profile"], { type: "query" }],
			{ name: "A" },
		);
		await client
			.prefetchQuery({
				queryKey: [["attendance", "ownHistory"], { type: "query" }],
				queryFn: () => Promise.reject(new Error("offline")),
				retry: false,
			})
			.catch(() => {});

		const kept = dehydrate(client, {
			shouldDehydrateQuery: shouldPersistQuery,
		}).queries.map((query) => queryPath(query.queryKey));
		expect(kept.sort()).toEqual(["broadcast.list", "identity.profile"]);
	});

	test("a snapshot is used only by the same account, build and age", () => {
		const now = 1_000_000_000;
		const snapshot: QuerySnapshot = {
			userId: "u1",
			buildId: "b1",
			savedAt: now - 1_000,
			state: { mutations: [], queries: [] },
		};
		expect(isUsableSnapshot(snapshot, "u1", now, "b1")).toBe(true);
		expect(isUsableSnapshot(snapshot, "u2", now, "b1")).toBe(false);
		expect(isUsableSnapshot(snapshot, "u1", now, "b2")).toBe(false);
		expect(
			isUsableSnapshot(snapshot, "u1", now + PERSIST_MAX_AGE_MS, "b1"),
		).toBe(false);
		expect(isUsableSnapshot(undefined, "u1", now, "b1")).toBe(false);
	});
});
