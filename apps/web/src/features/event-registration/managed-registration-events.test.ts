import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const source = (file: string) =>
	readFileSync(new URL(file, import.meta.url), "utf8");

test("registration listing caches by account, department, and page and requires a fresh authorized response", () => {
	const list = source("./managed-registration-events.tsx");
	expect(list).toMatch(
		/queryKey:\s*\[\s*\.\.\.getPersonalTrpc\(accountId\)\.activity\.listManagedEvents\.pathKey\(\),\s*departmentCode,\s*input,/,
	);
	expect(list).toContain("query.isFetchedAfterMount");
	expect(list).toContain('code === "FORBIDDEN"');
	expect(list).toContain(
		"trpcClient.activity.listManagedEvents.query(input, {",
	);
	expect(list).toContain("result.scope.accountId !== accountId");
	expect(list).toContain("result.scope.departmentCode !== departmentCode");
});

test("registration drafts can be reopened and management pages are invalidated after writes", () => {
	expect(source("./managed-registration-events.tsx")).toMatch(
		/\/events\/\$\{event\.eventId\}\/registration/,
	);
	expect(source("./registration-settings.tsx")).toContain(
		"api.activity.listManagedEvents.pathKey()",
	);
	expect(source("../events/form/draft-editor.tsx")).toContain(
		".activity.listManagedEvents.pathKey()",
	);
	expect(source("../events/event-list.tsx")).toContain(
		"/events?view=registration",
	);
});
