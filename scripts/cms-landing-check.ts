// Focused phase-3 HTTP proof. Only synthetic local contents and test R2 media.
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { verifyLocalProvisioningDatabase } from "../packages/api/src/modules/identity/provisioning/sr-provisioning";
import { createDb } from "../packages/db/src/index";

const root = resolve(import.meta.dir, "..");
const directory = resolve(root, ".private/cms-local");
const base = "http://127.0.0.1:3100";
const origin = "http://127.0.0.1:3101";
const prefix = `SIMULASI FASE3 ${randomUUID().slice(0, 8)}`;
const created: {
	contentId: string;
	slug: string;
	version: number;
	published: boolean;
}[] = [];
const results: Record<string, string> = {};
let cookie = "";
let step = "preflight";
function assert(value: unknown): asserts value {
	if (!value) throw new Error("CHECK_FAILED");
}
async function rpc(name: string, input: unknown) {
	const response = await fetch(`${base}/trpc/cms.${name}`, {
		method: "POST",
		headers: {
			Origin: origin,
			Cookie: cookie,
			"Content-Type": "application/json",
		},
		body: JSON.stringify(input),
		signal: AbortSignal.timeout(20_000),
	});
	assert(response.ok);
	const body = await response.json();
	assert(body.result && "data" in body.result);
	return body.result.data;
}
async function html(path: string, status = 200) {
	const response = await fetch(`http://127.0.0.1:3002${path}`, {
		signal: AbortSignal.timeout(30_000),
		redirect: "manual",
	});
	assert(response.status === status);
	return response.text();
}
async function content(
	category: "BERITA" | "DOKUMENTASI" | "PENGUMUMAN" | null,
	title: string,
	media: { mediaId: string; altText: string }[] = [],
	publish = true,
) {
	const item = await rpc("create", {
		section: category === null ? "PRESTASI" : "ARTIKEL",
		category,
		title,
		summary: null,
		body: `${prefix} isi\n\nTeks <script>contoh</script>, bukan HTML.`,
		media,
	});
	const tracked = { ...item, published: false };
	created.push(tracked);
	if (publish) {
		const privateDraft = await fetch(
			`${base}/api/public/cms/contents/${item.slug}`,
		);
		assert(
			privateDraft.status === 404 &&
				privateDraft.headers.get("cache-control") === "no-store",
		);
		const result = await rpc("publish", {
			contentId: item.contentId,
			expectedVersion: item.version,
		});
		tracked.version = result.version;
		tracked.published = true;
		assert(result.mediaSync?.pendingPublish === 0);
	}
	return tracked;
}

try {
	assert(process.argv[2] === "--allow-test-r2-writes");
	const config = parseEnv(
		readFileSync(resolve(directory, "server.env"), "utf8"),
	);
	const target = new URL(config.DATABASE_URL ?? "");
	assert(
		target.hostname === "127.0.0.1" &&
			target.port === "55432" &&
			target.pathname === "/resora_identity_test_cms_local",
	);
	const db = createDb({ DATABASE_URL: target.href });
	let mediaIds: string[];
	try {
		await verifyLocalProvisioningDatabase(db, target.href);
		const credentials = JSON.parse(
			readFileSync(resolve(directory, "editor.json"), "utf8"),
		);
		const login = await fetch(`${base}/api/auth/sign-in/username`, {
			method: "POST",
			headers: { Origin: origin, "Content-Type": "application/json" },
			body: JSON.stringify(credentials),
			signal: AbortSignal.timeout(10_000),
		});
		assert(login.ok);
		cookie = login.headers
			.getSetCookie()
			.map((line) => line.split(";")[0])
			.join("; ");
		const user = (await login.json()).user;
		const media = await db.$client.query(
			"SELECT id FROM cms_media WHERE uploader_user_id=$1 ORDER BY created_at DESC LIMIT 2",
			[user.id],
		);
		assert(media.rows.length === 2);
		mediaIds = media.rows.map((row) => row.id);
	} finally {
		await db.$client.end();
	}
	step = "create local editorial content";
	for (let index = 0; index < 13; index++)
		await content(
			index % 2 ? "DOKUMENTASI" : "BERITA",
			`${prefix} berita ${index}`,
			index === 12
				? mediaIds.map((mediaId, index) => ({
						mediaId,
						altText: `${prefix} gambar ${index + 1}`,
					}))
				: [],
		);
	const notice = await content("PENGUMUMAN", `${prefix} pengumuman`);
	const achievement = await content(null, `${prefix} prestasi`);
	const draft = await content("BERITA", `${prefix} draft`, [], false);
	results.draftPrivacy =
		"PASS (every new draft detail 404/no-store before publish)";
	step = "SSR homepage";
	const home = await html("/");
	assert(
		home.includes(`${prefix} berita 12`) &&
			home.includes(`${prefix} pengumuman`),
	);
	assert(!home.includes(`${prefix} draft`));
	results.home = "PASS (CMS news, image and announcement; no draft)";
	step = "SSR lists and global pagination";
	const firstPage = await html("/berita");
	const secondPage = await html("/berita?page=2");
	assert(
		firstPage.includes(`${prefix} berita 12`) &&
			!firstPage.includes(`${prefix} berita 0`),
	);
	assert(
		secondPage.includes(`${prefix} berita 0`) &&
			!secondPage.includes(`${prefix} berita 12`),
	);
	assert(firstPage.includes("Halaman berikutnya"));
	const notices = await html("/berita?kategori=pengumuman");
	assert(
		notices.includes(`${prefix} pengumuman`) &&
			notices.includes(`${prefix} isi`) &&
			!notices.includes(`${prefix} berita 12`),
	);
	assert((await html("/prestasi")).includes(`${prefix} prestasi`));
	results.lists =
		"PASS (news/documentation pages, announcement fallback, achievements)";
	step = "SSR detail and route category isolation";
	const article = created[12];
	assert(article);
	const detail = await html(`/berita/${article.slug}`);
	assert(
		detail.includes(`${prefix} gambar`) &&
			detail.includes("&lt;script&gt;contoh&lt;/script&gt;"),
	);
	for (const item of [notice, achievement, draft])
		await html(`/berita/${item.slug}`, 404);
	results.detail =
		"PASS (gallery retained, text escaped, wrong categories/draft return 404)";
	const api = await fetch(`${base}/api/public/cms/contents/${article.slug}`);
	assert(api.headers.get("cache-control") === "no-store");
	const initial = await api.json();
	assert(
		initial.images.length === 2 &&
			initial.images.every(
				(item: { width: number; height: number }) =>
					item.width === 128 && item.height === 96,
			),
	);
	const image = initial.coverImage;
	const media = await fetch(image.url);
	assert(
		media.ok && media.headers.get("cache-control")?.includes("max-age=300"),
	);
	results.cache = "PASS (content no-store, new media max-age=300)";
	step = "edit published content and replace cover";
	const fields = {
		section: "ARTIKEL",
		category: "BERITA",
		title: `${prefix} judul diedit`,
		summary: "SIMULASI ringkasan edit",
		body: `${prefix} isi diperbarui`,
		media: [{ mediaId: mediaIds[1], altText: `${prefix} gambar pengganti` }],
	};
	const updated = await rpc("update", {
		...fields,
		contentId: article.contentId,
		expectedVersion: article.version,
	});
	article.version = updated.version;
	assert(updated.mediaSync?.pendingWithdrawal === 0);
	const edited = await html(`/berita/${article.slug}`);
	assert(
		edited.includes(fields.title) &&
			edited.includes(fields.body) &&
			edited.includes(`${prefix} gambar pengganti`),
	);
	const changed = await (
		await fetch(`${base}/api/public/cms/contents/${article.slug}`)
	).json();
	assert(
		changed.images.length === 1 &&
			changed.coverImage.url === initial.images[1].url,
	);
	results.editAndMedia =
		"PASS (published edit visible, two-image gallery, cover replacement)";
	const removed = await rpc("update", {
		...fields,
		media: [],
		contentId: article.contentId,
		expectedVersion: article.version,
	});
	article.version = removed.version;
	const emptyGallery = await (
		await fetch(`${base}/api/public/cms/contents/${article.slug}`)
	).json();
	assert(
		emptyGallery.coverImage === null &&
			emptyGallery.images.length === 0 &&
			removed.mediaSync?.pendingWithdrawal === 0,
	);
	assert(
		!(await html(`/berita/${article.slug}`)).includes(
			`${prefix} gambar pengganti`,
		),
	);
	results.removeMedia =
		"PASS (API and SSR no longer reference withdrawn images)";
	const missingImage = await fetch(
		new URL(`/cms/missing-${randomUUID()}`, image.url),
		{ signal: AbortSignal.timeout(10_000) },
	);
	assert(missingImage.status === 404);
	results.missingMedia =
		"PASS (public media origin returns HTTP 404; visual fallback NOT TESTED)";
} catch {
	results[step] = "FAIL (private details suppressed)";
	process.exitCode = 1;
} finally {
	for (const item of created.filter((entry) => entry.published)) {
		try {
			await rpc("unpublish", {
				contentId: item.contentId,
				expectedVersion: item.version,
			});
			item.published = false;
		} catch {
			results.cleanup = "FAIL (some synthetic content may remain published)";
			process.exitCode = 1;
		}
	}
	if (!results.cleanup)
		results.cleanup =
			"PASS (new publications withdrawn; original private media retained)";
	if (created[12] && results.detail) {
		try {
			await html(`/berita/${created[12].slug}`, 404);
			results.withdrawal = "PASS (detail becomes 404 on next request)";
		} catch {
			results.withdrawal = "FAIL";
			process.exitCode = 1;
		}
	}
	writeFileSync(
		resolve(directory, "phase3-results.json"),
		JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2),
		{ mode: 0o600 },
	);
	console.info(JSON.stringify(results, null, 2));
}
