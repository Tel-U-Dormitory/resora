import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import * as jsx from "react/jsx-runtime";
import ts from "typescript";
import * as feedback from "../../components/event-feedback";
import { queryErrorMessage } from "../../utils/request-error";

type Node = { type: unknown; props: Record<string, unknown> };
const isNode = (value: object): value is Node =>
	"props" in value && "type" in value;
function nodes(value: unknown): Node[] {
	if (Array.isArray(value)) return value.flatMap(nodes);
	if (!value || typeof value !== "object") return [];
	if (!isNode(value)) return Object.values(value).flatMap(nodes);
	return [value, ...Object.values(value.props ?? {}).flatMap(nodes)];
}
function text(value: unknown): string {
	if (Array.isArray(value)) return value.map(text).join(" ");
	if (typeof value === "string" || typeof value === "number")
		return String(value);
	if (!value || typeof value !== "object") return "";
	const source = isNode(value) ? (value.props ?? {}) : value;
	return Object.entries(source)
		.filter(([key]) => key !== "className")
		.map(([, item]) => text(item))
		.join(" ");
}
const urlTab = { value: "kehadiran" };
function fixture(file: string) {
	const state: unknown[] = [];
	let cursor = 0;
	const actions: string[] = [];
	const queries: Record<string, unknown>[] = [];
	let result: Record<string, unknown> = {};
	let effects: (() => void)[] = [];
	const mocks: Record<string, unknown> = {
		"react/jsx-runtime": jsx,
		react: {
			useState: (initial: unknown) => {
				const index = cursor++;
				if (!(index in state)) state[index] = initial;
				return [
					state[index],
					(value: unknown) => {
						state[index] = value;
					},
				];
			},
			useEffect: (callback: () => void) => effects.push(callback),
		},
		"@tanstack/react-query": {
			useInfiniteQuery: (options: Record<string, unknown>) => {
				queries.push(options);
				return {
					isPending: false,
					isFetching: false,
					fetchNextPage: () => actions.push("next"),
					refetch: () => actions.push("retry"),
					...result,
				};
			},
			useQuery: (options: Record<string, unknown>) => {
				queries.push(options);
				return {
					isPending: false,
					isFetching: false,
					retry: false,
					refetch: () => actions.push("retry"),
					...result,
				};
			},
		},
		"@/utils/trpc": {
			trpc: {
				identity: {
					profile: {
						queryOptions: () => ({
							operation: "profile",
							queryKey: ["profile"],
						}),
					},
				},
				attendance: {
					ownHistory: {
						queryOptions: (input: unknown) => ({
							operation: "history",
							queryKey: ["history", input],
							input,
						}),
					},
				},
			},
			trpcClient: {
				attendance: {
					ownHistory: {
						query: async (input: unknown) => {
							actions.push(`history:${JSON.stringify(input)}`);
							return { items: [], nextOffset: null };
						},
					},
				},
			},
			clearClientCache: () => actions.push("clear"),
		},
		"next/navigation": {
			useRouter: () => ({
				replace: (path: string) => actions.push(path),
				refresh: () => actions.push("refresh"),
			}),
		},
		"next/link": { __esModule: true, default: "a" },
		"next-themes": {
			useTheme: () => ({
				theme: "light",
				resolvedTheme: "light",
				setTheme: (value: string) => actions.push(value),
			}),
		},
		"lucide-react": new Proxy({}, { get: (_, name) => String(name) }),
		"@/utils/request-error": { queryErrorMessage },
		"../../components/event-feedback": feedback,
		"@/components/event-feedback": feedback,
		"@/components/page-subnav": {
			useUrlTab: () => [
				urlTab.value,
				(next: string) => actions.push(`tab:${next}`),
			],
		},
		"@/components/native/page": { Page: "Page", PageBanner: "PageBanner" },
		"@/components/native/list": Object.fromEntries(
			[
				"DetailList",
				"ListGroup",
				"ListMessage",
				"ListRow",
				"ListSkeleton",
				"LoadMore",
				"SectionLabel",
				"Segmented",
				"StatusDot",
			].map((name) => [name, name]),
		),
		"@resora/ui/components/bottom-sheet": { BottomSheet: "BottomSheet" },
		"@/features/attendance/public": {
			AttendanceHistoryList: "AttendanceHistoryList",
		},
		"../auth/password-change-form": {
			__esModule: true,
			default: "PasswordChangeForm",
		},
		"../card/identity-qr-panel": {
			__esModule: true,
			default: "IdentityQrPanel",
		},
	};
	for (const group of ["avatar", "card", "skeleton"]) {
		const names =
			group === "card"
				? ["Card", "CardContent", "CardHeader"]
				: group === "avatar"
					? ["Avatar", "AvatarFallback"]
					: ["Skeleton"];
		mocks[`@resora/ui/components/${group}`] = Object.fromEntries(
			names.map((name) => [name, name]),
		);
		mocks[`@/components/ui/${group}`] = mocks[`@resora/ui/components/${group}`];
	}
	const transport = mocks["@/utils/trpc"] as {
		trpc: unknown;
		getPersonalTrpc?: (userId: string) => unknown;
	};
	transport.getPersonalTrpc = (userId: string) => {
		actions.push(`viewer:${userId}`);
		return transport.trpc;
	};
	mocks["@/components/ui/button"] = { Button: "Button" };
	mocks["@/components/empty-state"] = { EmptyState: "EmptyState" };
	mocks["./excuse-requests"] = {
		AttendanceExcuseSection: "AttendanceExcuseSection",
	};
	mocks["@/lib/auth-client"] = {
		authClient: { signOut: async () => ({}) },
	};
	mocks.sonner = { toast: { error: () => {}, success: () => {} } };
	const code = ts.transpileModule(
		readFileSync(new URL(file, import.meta.url), "utf8"),
		{
			compilerOptions: {
				target: ts.ScriptTarget.ES2022,
				module: ts.ModuleKind.CommonJS,
				jsx: ts.JsxEmit.ReactJSX,
			},
		},
	).outputText;
	const exports: Record<string, (props: { userId: string }) => Node> = {};
	new Function("require", "exports", code)((name: string) => {
		if (!(name in mocks)) throw Error(`Missing mock ${name}`);
		return mocks[name];
	}, exports);
	return {
		queries,
		actions,
		setResult: (value: Record<string, unknown>) => {
			result = value;
		},
		render: () => {
			cursor = 0;
			effects = [];
			const tree = exports.default({ userId: "synthetic-user" });
			for (const effect of effects) effect();
			return tree;
		},
		renderList: () => {
			cursor = 0;
			effects = [];
			const tree = exports.AttendanceHistoryList({ userId: "synthetic-user" });
			for (const effect of effects) effect();
			return tree;
		},
	};
}
const identity = {
	actor: "SR",
	name: "Synthetic SR",
	nim: "SYNTHETIC",
	email: null,
	department: "RnD",
	position: "Anggota",
	building: null,
	isActive: true,
};
test("profile shows only available personal fields, attendance in Profil and no invented periods or scores", () => {
	const f = fixture("../../features/identity/profile/sr-profile.tsx");
	f.setResult({ data: identity });
	urlTab.value = "kehadiran";
	let tree = f.render();
	const history = nodes(tree).find(
		(node) => node.type === "AttendanceHistoryList",
	);
	expect(history?.props.userId).toBe("synthetic-user");
	expect(text(tree)).not.toContain("92%");
	expect(f.queries[0]?.placeholderData).toBeUndefined();
	expect(f.queries[0]?.refetchOnMount).toBe("always");
	urlTab.value = "akun";
	const akun = fixture("../../features/identity/profile/sr-profile.tsx");
	akun.setResult({ data: identity });
	tree = akun.render();
	expect(text(tree)).toContain("Belum tersedia");
	expect(text(tree)).toContain("NIM");
	expect(
		nodes(tree).filter((node) => node.type === "PasswordChangeForm"),
	).toHaveLength(1);
	const system = fixture("../../features/identity/profile/sr-profile.tsx");
	system.setResult({
		data: { ...identity, actor: "SYSTEM_ADMIN", username: "synthetic-admin" },
	});
	urlTab.value = "kehadiran";
	const systemTree = system.render();
	expect(
		nodes(systemTree).some(
			(node) =>
				node.type === "AttendanceHistoryList" || node.type === "Segmented",
		),
	).toBe(false);
	expect(text(systemTree)).not.toContain("NIM");
	expect(text(systemTree)).toContain("Username");
});
test("profile hides cached identity on errors and clears cache before auth redirect", () => {
	const f = fixture("../../features/identity/profile/sr-profile.tsx");
	f.setResult({
		data: identity,
		error: { message: "PASSWORD_CHANGE_REQUIRED", data: { code: "FORBIDDEN" } },
	});
	const tree = f.render();
	expect(text(tree)).not.toContain("Synthetic SR");
	expect(f.actions).toEqual([
		"viewer:synthetic-user",
		"clear",
		"/change-password",
		"refresh",
	]);
	f.setResult({ isPending: true, fetchStatus: "paused" });
	expect(text(f.render())).toContain("Sambungkan internet");
});

const historyItem = {
	event: {
		id: "synthetic-event",
		title: "Kegiatan sintetis",
		status: "CLOSED",
		startsAt: "2026-11-25T23:00:00.000Z",
		endsAt: "2026-11-26T02:00:00.000Z",
	},
	presence: "PRESENT",
	attendanceAt: "2026-11-26T00:30:00.000Z",
	timingClass: "LATE",
	lateMinutes: 5,
	source: "MANUAL",
};
const historyPages = (items: unknown[], nextOffset: number | null) => ({
	data: { pages: [{ items, nextOffset }] },
	hasNextPage: nextOffset !== null,
});
test("own history preserves server presence/timing, WIB and personal incremental loading without new metrics or user selectors", async () => {
	const f = fixture("../../features/attendance/own-history.tsx");
	f.setResult(historyPages([historyItem], 25));
	let tree = f.renderList();
	const query = f.queries[0] as {
		queryKey: unknown[];
		refetchOnMount: string;
		queryFn: (context: { pageParam: number }) => Promise<unknown>;
		getNextPageParam: (page: { nextOffset: number | null }) => unknown;
	};
	expect(query.refetchOnMount).toBe("always");
	expect(JSON.stringify(query.queryKey)).toContain(
		"personal:synthetic-user:v1",
	);
	await query.queryFn({ pageParam: 25 });
	expect(f.actions).toContain('history:{"offset":25,"limit":25}');
	expect(query.getNextPageParam({ nextOffset: 25 })).toBe(25);
	expect(query.getNextPageParam({ nextOffset: null })).toBeUndefined();
	expect(text(tree)).toContain("07.30");
	expect(text(tree)).toContain("WIB");
	expect(text(tree)).toContain("Hadir");
	const row = nodes(tree).find((node) => node.type === "ListRow");
	if (!row) throw Error("History row missing");
	(row.props.onClick as () => void)();
	tree = f.renderList();
	expect(text(tree)).toContain("Terlambat 5 mnt");
	expect(text(tree)).toContain("Dicatat manual");
	const more = nodes(tree).find((node) => node.type === "LoadMore");
	if (!more) throw Error("Load more missing");
	(more.props.onClick as () => void)();
	expect(f.actions).toContain("next");
	const absent = fixture("../../features/attendance/own-history.tsx");
	absent.setResult(
		historyPages(
			[
				{
					...historyItem,
					attendanceAt: null,
					timingClass: null,
					source: null,
					presence: "ABSENT",
				},
			],
			null,
		),
	);
	tree = absent.renderList();
	expect(text(tree)).toContain("Tidak hadir");
	expect(text(tree)).not.toContain("07.30");
	expect(nodes(tree).some((node) => node.type === "LoadMore")).toBe(false);
});
test("own history hides cached rows after errors and separates loading, offline and empty", () => {
	const f = fixture("../../features/attendance/own-history.tsx");
	f.setResult({
		...historyPages([historyItem], 25),
		error: Error("private failure"),
		isFetchNextPageError: false,
	});
	let tree = f.renderList();
	expect(text(tree)).not.toContain(historyItem.event.title);
	expect(nodes(tree).some((node) => node.type === "LoadMore")).toBe(false);
	f.setResult({ isPending: true, fetchStatus: "paused" });
	tree = f.renderList();
	expect(text(tree)).toContain("Memuat riwayat");
	expect(text(tree)).toContain("offline");
	f.setResult(historyPages([], null));
	expect(text(f.renderList())).toContain("Belum ada riwayat");
});

test("actual tRPC personal keys isolate accounts without sending identity to the API", async () => {
	const previous = process.env.SERVER_URL;
	process.env.SERVER_URL = "http://127.0.0.1:4101";
	try {
		const { getPersonalTrpc } = await import("../../utils/trpc");
		const a = getPersonalTrpc("synthetic-a");
		const b = getPersonalTrpc("synthetic-b");
		expect(a.identity.profile.queryKey()).not.toEqual(
			b.identity.profile.queryKey(),
		);
		const key = a.attendance.ownHistory.queryKey({ offset: 25, limit: 25 });
		expect(key[1]).toEqual(["attendance", "ownHistory"]);
		expect(key[2]?.input).toEqual({ offset: 25, limit: 25 });
		expect(key).not.toEqual(
			b.attendance.ownHistory.queryKey({ offset: 25, limit: 25 }),
		);
	} finally {
		if (previous === undefined) delete process.env.SERVER_URL;
		else process.env.SERVER_URL = previous;
	}
});
