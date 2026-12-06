// Explicitly opt-in: creates synthetic content in the isolated local DB and
// new objects in the user-approved TEST R2 buckets. Never imports remote DB env.
import { randomBytes } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

const root = resolve(import.meta.dir, "..");
const privateDirectory = resolve(root, ".private/cms-local");
const base = "http://127.0.0.1:3100";
const origin = "http://127.0.0.1:3101";
const cookies = new Map<string, string>();
const results: Record<string, string> = {};
let step = "preflight";

function assert(value: unknown): asserts value {
	if (!value) throw new Error("SMOKE_ASSERTION_FAILED");
}

async function request(path: string, body?: unknown) {
	const response = await fetch(`${base}${path}`, {
		method: body === undefined ? "GET" : "POST",
		headers: {
			Origin: origin,
			"Content-Type": "application/json",
			Cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join("; "),
		},
		body: body === undefined ? undefined : JSON.stringify(body),
		signal: AbortSignal.timeout(20_000),
	});
	for (const line of response.headers.getSetCookie()) {
		const pair = line.split(";")[0] ?? "";
		const split = pair.indexOf("=");
		cookies.set(pair.slice(0, split), pair.slice(split + 1));
	}
	assert(response.ok);
	return response.json();
}

async function rpc(name: string, input: unknown) {
	const body = await request(`/trpc/cms.${name}`, input);
	assert(body.result && "data" in body.result);
	return body.result.data;
}

async function main() {
	assert(process.argv[2] === "--allow-test-r2-writes");
	const config = parseEnv(
		readFileSync(resolve(privateDirectory, "server.env"), "utf8"),
	);
	const url = new URL(config.DATABASE_URL ?? "");
	assert(
		url.hostname === "127.0.0.1" &&
			url.port === "55432" &&
			url.pathname === "/resora_identity_test_cms_local",
	);
	const { createDb } = await import("../packages/db/src/index");
	const db = createDb({ DATABASE_URL: url.href });
	try {
		const identity = await db.$client.query(
			"SELECT current_database() AS name, inet_server_port() AS port, host(inet_server_addr()) AS host",
		);
		assert(
			identity.rows[0]?.name === "resora_identity_test_cms_local" &&
				identity.rows[0]?.port === 55432 &&
				identity.rows[0]?.host === "127.0.0.1",
		);
	} finally {
		await db.$client.end();
	}
	const passwordFile = resolve(privateDirectory, "editor.json");
	let password: string;
	try {
		password = JSON.parse(readFileSync(passwordFile, "utf8")).password;
	} catch {
		const { readCsv } = await import(
			"../packages/api/src/modules/identity/provisioning/provisioning-csv"
		);
		const directory = resolve(root, ".private/system-admin-bootstrap");
		const files = readdirSync(directory).map((name) =>
			resolve(directory, name, "credentials.csv"),
		);
		const row = files
			.map((file) =>
				readCsv(readFileSync(file, "utf8")).find(
					(record) => record[0] === "cms.local.editor",
				),
			)
			.find(Boolean);
		assert(row);
		password = row[3] ?? "";
	}
	step = "editor login";
	await request("/api/auth/sign-in/username", {
		username: "cms.local.editor",
		password,
	});
	const session = await request("/api/auth/get-session");
	assert(session?.user?.username === "cms.local.editor");
	const nextPassword = `${randomBytes(24).toString("base64url")}Aa1!`;
	step = "editor password rotation";
	await request("/api/auth/change-password", {
		currentPassword: password,
		newPassword: nextPassword,
		revokeOtherSessions: true,
	});
	writeFileSync(
		passwordFile,
		JSON.stringify({ username: "cms.local.editor", password: nextPassword }),
		{ mode: 0o600 },
	);
	results.editorAuthentication = "PASS (login and normal password rotation)";
	const sharp = createRequire(resolve(root, "packages/api/package.json"))(
		"sharp",
	);
	async function upload(background: string) {
		step = "R2 upload intent";
		const intent = await rpc("createUploadIntent", {
			contentType: "image/png",
		});
		const preflight = await fetch(intent.upload.url, {
			method: "OPTIONS",
			headers: {
				Origin: origin,
				"Access-Control-Request-Method": "PUT",
				"Access-Control-Request-Headers": "content-type,if-none-match",
			},
			signal: AbortSignal.timeout(20_000),
		});
		const allowedOrigin = preflight.headers.get("access-control-allow-origin");
		results.uploadCors =
			preflight.ok && (allowedOrigin === origin || allowedOrigin === "*")
				? "PASS"
				: `BLOCKED (preflight HTTP ${preflight.status}; configure test bucket origin ${origin})`;
		const bytes = await sharp({
			create: { width: 128, height: 96, channels: 3, background },
		})
			.png()
			.toBuffer();
		step = "R2 signed PUT";
		const uploaded = await fetch(intent.upload.url, {
			method: "PUT",
			headers: intent.upload.headers,
			body: bytes,
			signal: AbortSignal.timeout(20_000),
		});
		if (!uploaded.ok) {
			const errorCode =
				/<Code>([A-Za-z0-9_]+)<\/Code>/.exec(await uploaded.text())?.[1] ??
				"UNCLASSIFIED";
			results.signedPutStatus = `HTTP ${uploaded.status} ${errorCode}`;
		}
		assert(uploaded.ok);
		results.signedPutStatus = `HTTP ${uploaded.status}`;
		step = "unsigned private GET";
		const unsigned = new URL(intent.upload.url);
		unsigned.search = "";
		const denied = await fetch(unsigned, {
			signal: AbortSignal.timeout(20_000),
		});
		results.unsignedPrivateStatus = `HTTP ${denied.status}`;
		const denialCode = /<Code>([A-Za-z0-9_]+)<\/Code>/.exec(
			await denied.text(),
		)?.[1];
		if (denialCode) results.unsignedPrivateCode = denialCode;
		assert(
			[401, 403, 404].includes(denied.status) ||
				(denied.status === 400 &&
					["InvalidArgument", "InvalidRequest", "AccessDenied"].includes(
						denialCode ?? "",
					)),
		);
		results.privateMediaUnsignedAccess = "PASS (denied)";
		step = "R2 complete upload";
		const completed = await rpc("completeUpload", {
			uploadIntentId: intent.uploadIntentId,
		});
		assert(completed.width === 128 && completed.height === 96);
		results.uploadAndMetadata = "PASS";
		return completed.mediaId as string;
	}
	const mediaId = await upload("#cc2244");
	const secondMediaId = await upload("#22aa88");
	const fields = {
		section: "ARTIKEL",
		category: "BERITA",
		title: `SIMULASI — Fase 2 media probe ${Date.now()}`,
		summary: "Konten sintetis pengujian storage lokal, bukan publikasi nyata.",
		body: "SIMULASI FASE 2. Dibuat oleh smoke test lokal.",
		media: [{ mediaId, altText: "Gambar sintetis merah 128 × 96" }],
	};
	step = "CMS editor create and publish";
	const created = await rpc("create", fields);
	let version = created.version;
	const published = await rpc("publish", {
		contentId: created.contentId,
		expectedVersion: version,
	});
	version = published.version;
	assert(published.mediaSync?.pendingPublish === 0);
	const detail = await request(`/api/public/cms/contents/${created.slug}`);
	assert(
		detail.coverImage?.alt === fields.media[0]?.altText &&
			detail.coverImage.width === 128 &&
			detail.images.length === 1,
	);
	const publicImage = await fetch(detail.coverImage.url, {
		signal: AbortSignal.timeout(20_000),
	});
	assert(
		publicImage.ok &&
			publicImage.headers.get("content-type")?.includes("image/"),
	);
	results.publicMedia = "PASS (HTTPS GET, alt, dimensions, cover/gallery)";
	step = "CMS cover replacement";
	const updated = await rpc("update", {
		...fields,
		media: [
			{ mediaId: secondMediaId, altText: "Gambar sintetis hijau 128 × 96" },
		],
		contentId: created.contentId,
		expectedVersion: version,
	});
	version = updated.version;
	const replacement = await request(`/api/public/cms/contents/${created.slug}`);
	assert(
		replacement.coverImage?.url !== detail.coverImage.url &&
			replacement.coverImage?.alt.includes("hijau"),
	);
	results.coverReplacement = "PASS";
	step = "CMS remove image references";
	const removed = await rpc("update", {
		...fields,
		media: [],
		contentId: created.contentId,
		expectedVersion: version,
	});
	version = removed.version;
	const withoutImages = await request(
		`/api/public/cms/contents/${created.slug}`,
	);
	assert(
		withoutImages.coverImage === null && withoutImages.images.length === 0,
	);
	assert(removed.mediaSync?.pendingWithdrawal === 0);
	results.removeReferences = "PASS (no pending origin withdrawal)";
	await rpc("unpublish", {
		contentId: created.contentId,
		expectedVersion: version,
	});
	results.syntheticContentCleanup =
		"PASS (unpublished; private originals retained by CMS policy)";
	step = "done";
	if (Object.values(results).some((value) => value.startsWith("BLOCKED")))
		process.exitCode = 1;
}

try {
	await main();
} catch (error) {
	if (error instanceof Error) {
		results.failureType = error.name;
		const code = "code" in error ? String(error.code) : "";
		if (/^[A-Za-z0-9_]+$/.test(code)) results.failureCode = code;
		results.failureCategories = [
			"certificate",
			"body",
			"header",
			"timeout",
			"url",
			"connect",
		]
			.filter((word) => error.message.toLowerCase().includes(word))
			.join(",");
	}
	results[step] =
		"FAIL (details suppressed to protect credentials and signed URLs)";
	process.exitCode = 1;
} finally {
	writeFileSync(
		resolve(privateDirectory, "smoke-results.json"),
		JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2),
		{ mode: 0o600 },
	);
	console.info(JSON.stringify(results, null, 2));
}
