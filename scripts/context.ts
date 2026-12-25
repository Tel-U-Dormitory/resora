/**
 * Menjaga dokumen tetap cocok dengan kode.
 *
 *   pnpm run context      mengisi bagian otomatis CONTEXT.md dan tiap implementasi.md,
 *                         lalu mencetak keadaan git dan modul yang dokumennya perlu dibaca ulang
 *   pnpm run check:docs   menolak bagian otomatis yang basi, kode tanpa dokumen modul,
 *                         folder dan perintah yang belum tercatat, tautan mati, serta
 *                         path dan perintah yang sudah tidak ada
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { appRouter } from "../packages/api/src/routers/index";
import { tableOwners } from "../packages/config/src/architecture";
import { type DocModule, docModules, technicalRouters } from "./module-map";

const root = fileURLToPath(new URL("../", import.meta.url));
/** Akhir baris disamakan karena Git di Windows bisa menyimpan CRLF. */
const read = (path: string) =>
	readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
const manifest = JSON.parse(read("package.json")) as {
	version: string;
	scripts: Record<string, string>;
};
const BLOCK = /<!-- OTOMATIS:MULAI -->[\s\S]*<!-- OTOMATIS:SELESAI -->/;
const NOTE = "Diisi `pnpm run context`. Jangan disunting tangan.";

function git(...args: string[]) {
	return Bun.spawnSync(["git", ...args], { cwd: root }).stdout.toString();
}

/** Berkas yang ikut git, termasuk yang baru dan belum di-commit. */
const files = [
	...new Set(
		git("ls-files", "-z", "--cached", "--others", "--exclude-standard").split(
			"\0",
		),
	),
]
	.filter((path) => path && existsSync(join(root, path)))
	.sort();
const procedures = Object.entries(
	appRouter._def.procedures as unknown as Record<
		string,
		{ _def: { type: "query" | "mutation" | "subscription" } }
	>,
).map(([name, procedure]) => ({
	name,
	writes: procedure._def.type !== "query",
}));

const code = (values: string[]) =>
	values.map((value) => `\`${value}\``).join(", ");

function folders(path: string) {
	return readdirSync(join(root, path), { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => entry.name)
		.sort();
}

function countBy(values: string[]) {
	const counts = new Map<string, number>();
	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
	return [...counts].sort(([a], [b]) => (a < b ? -1 : 1));
}

function routes() {
	return readdirSync(join(root, "apps/web/src/app"), {
		recursive: true,
		encoding: "utf8",
	})
		.filter((path) => path.endsWith("page.tsx"))
		.map(
			(path) =>
				`/${path
					.replaceAll("\\", "/")
					.replace(/\/?page\.tsx$/, "")
					.replace(/\([^)]+\)\/?/g, "")
					.replace(/\/$/, "")}`,
		)
		.sort();
}

function generated() {
	const migrations = folders("packages/db/src/migrations");
	const pages = routes();
	return [
		"<!-- OTOMATIS:MULAI -->",
		"## Isi kode",
		"",
		NOTE,
		"",
		`- **Versi:** ${manifest.version}`,
		`- **Migrasi:** ${migrations.length}, terakhir \`${migrations.at(-1)}\``,
		`- **Modul API:** ${code(folders("packages/api/src/modules"))}`,
		`- **Fitur web:** ${code(folders("apps/web/src/features"))}`,
		`- **Prosedur tRPC (${procedures.length}):** ${countBy(
			procedures.map(({ name }) => name.split(".")[0] ?? name),
		)
			.map(([name, count]) => `\`${name}\` ${count}`)
			.join(", ")}`,
		`- **Halaman (${pages.length}):** ${code(pages)}`,
		"<!-- OTOMATIS:SELESAI -->",
	].join("\n");
}

/** `path` sama dengan `prefix`, ada di dalamnya, atau berbeda ekstensinya saja. */
const owns = (prefix: string, path: string) =>
	path === prefix ||
	path.startsWith(`${prefix}/`) ||
	path.startsWith(`${prefix}.`);
const ownsCode = (module: DocModule, path: string) =>
	module.code.some((prefix) => owns(prefix, path));
const ownsRoute = (module: DocModule, route: string) =>
	module.routes.some(
		(prefix) => route === prefix || route.startsWith(`${prefix}/`),
	);
const isTest = (path: string) => /\.test\.tsx?$/.test(path);

/** Nama yang diekspor satu berkas, tanpa tipe. */
function exportsOf(source: string) {
	return [
		...source.matchAll(
			/^export (?:default )?(?:async )?(?:function|const|class) (\w+)/gm,
		),
	].map((match) => match[1] ?? "");
}

/** Kode galat yang dilempar server, dipakai untuk mencari kalimatnya di web. */
function errorsOf(source: string) {
	return [
		...source.matchAll(/fail\(\s*"[A-Z_]+",\s*"([A-Z][A-Z_]+)"/g),
		...source.matchAll(/message:\s*"([A-Z][A-Z0-9]*_[A-Z0-9_]+)"/g),
	].map((match) => match[1] ?? "");
}

const sentences = new Map(
	files
		.filter((path) => /^apps\/web\/src\/.*\.tsx?$/.test(path) && !isTest(path))
		.flatMap((path) => [
			...read(path).matchAll(/^\s*([A-Z][A-Z0-9]*_[A-Z0-9_]+):\s*"([^"]+)"/gm),
		])
		.map((match) => [match[1] ?? "", match[2] ?? ""] as const),
);

function table(head: string[], rows: string[][]) {
	return [head, head.map(() => "---"), ...rows].map(
		(cells) => `| ${cells.join(" | ")} |`,
	);
}

const webSource = files
	.filter((path) => /^apps\/web\/src\/.*\.tsx?$/.test(path))
	.map(read)
	.join("\n");
/** Prosedur yang tidak disebut kode web sama sekali. */
const withoutScreen = (router: string) =>
	procedures
		.map(({ name }) => name)
		.filter(
			(name) =>
				name.startsWith(`${router}.`) &&
				!new RegExp(`\\b${name.replace(".", "\\.")}\\b`).test(webSource),
		);

const MAX_NAMES = 8;
function implementation(module: DocModule) {
	const own = files.filter((path) => ownsCode(module, path));
	const sources = own.filter((path) => !isTest(path));
	const list = (router: string, writes: boolean) =>
		code(
			procedures
				.filter(
					({ name, ...item }) =>
						name.startsWith(`${router}.`) && item.writes === writes,
				)
				.map(({ name }) => name.slice(router.length + 1)),
		) || "tidak ada";
	const tables = Object.entries(tableOwners)
		.filter(([, owner]) => module.tables.includes(owner))
		.map(([name]) => name);
	const unused = module.routers.flatMap(withoutScreen);
	const errors = [
		...new Set(
			sources
				.filter((path) => path.startsWith("packages/"))
				.flatMap((path) => errorsOf(read(path))),
		),
	].sort();
	const lines = [
		"<!-- OTOMATIS:MULAI -->",
		"## Isi kode",
		"",
		NOTE,
		"",
		"### Halaman",
		"",
		...routes()
			.filter((route) => ownsRoute(module, route))
			.map((route) => `- \`${route}\``),
		"",
		"### Prosedur tRPC",
		"",
		...table(
			["Router", "Membaca", "Mengubah"],
			module.routers.map((router) => [
				`\`${router}\``,
				list(router, false),
				list(router, true),
			]),
		),
		...(unused.length ? ["", `Belum dipakai layar: ${code(unused)}.`] : []),
		"",
		"### Tabel database",
		"",
		tables.length ? code(tables) : "Tidak punya tabel sendiri.",
	];
	if (errors.length)
		lines.push(
			"",
			"### Kode galat",
			"",
			...table(
				["Kode dari server", "Kalimat di layar"],
				errors.map((error) => [
					`\`${error}\``,
					sentences.get(error) ?? "pesan umum layarnya",
				]),
			),
		);
	lines.push("", "### Berkas dan isinya");
	for (const [folder] of countBy(sources.map((path) => dirname(path))))
		lines.push(
			"",
			`**\`${folder}\`**`,
			"",
			...table(
				["Berkas", "Yang diekspor"],
				sources
					.filter((path) => dirname(path) === folder)
					.map((path) => {
						const names = /\.tsx?$/.test(path) ? exportsOf(read(path)) : [];
						const rest = names.length - MAX_NAMES;
						return [
							`\`${path.slice(folder.length + 1)}\``,
							names.length
								? code(names.slice(0, MAX_NAMES)) +
									(rest > 0 ? `, dan ${rest} lagi` : "")
								: "meneruskan ekspor atau tipe saja",
						];
					}),
			),
		);
	const tests = own.filter(isTest);
	lines.push(
		"",
		"### Tes",
		"",
		...(tests.length
			? tests.map((path) => `- \`${path}\``)
			: ["Belum ada tes khusus."]),
		"<!-- OTOMATIS:SELESAI -->",
	);
	return lines.join("\n");
}

const prdPath = (name: string) => `docs/modules/${name}/prd.md`;
const implementationPath = (name: string) =>
	`docs/modules/${name}/implementasi.md`;

/** Kode, router, rute, dan tabel yang belum punya tepat satu dokumen modul. */
function unmapped() {
	const found: string[] = [];
	const modules = Object.entries(docModules);
	const check = (label: string, owned: (module: DocModule) => boolean) => {
		const names = modules
			.filter(([, module]) => owned(module))
			.map(([name]) => name);
		if (names.length !== 1)
			found.push(
				`scripts/module-map.ts: ${label} ${
					names.length ? `dimiliki ganda (${names})` : "belum masuk modul"
				}`,
			);
	};
	for (const path of files)
		if (
			/^(packages\/api\/src\/(modules|application|transport|contracts)|apps\/web\/src\/features|packages\/auth\/src)\//.test(
				path,
			) ||
			path.startsWith("apps/server/src/public-")
		)
			check(path, (module) => ownsCode(module, path));
	for (const route of routes())
		check(`rute ${route}`, (module) => ownsRoute(module, route));
	for (const [router] of countBy(
		procedures.map(({ name }) => name.split(".")[0] ?? name),
	))
		if (!technicalRouters.includes(router))
			check(`router ${router}`, (module) => module.routers.includes(router));
	for (const owner of new Set(Object.values(tableOwners)))
		check(`tabel milik ${owner}`, (module) => module.tables.includes(owner));
	for (const [name, module] of modules)
		for (const prefix of module.code)
			if (!files.some((path) => owns(prefix, path)))
				found.push(
					`scripts/module-map.ts: ${name} menunjuk ${prefix} yang sudah tidak ada`,
				);
	for (const name of folders("docs/modules"))
		if (!docModules[name])
			found.push(`docs/modules/${name}: belum ada di scripts/module-map.ts`);
	return found;
}

/** Bagian yang membuat PRD tiap modul bisa dibandingkan. */
const PRD_SECTIONS = [
	"Masalah dan tujuan",
	"Pengguna dan hak",
	"Alur utama",
	"Kebutuhan",
	"Aturan dan batas",
	"Keadaan gagal",
	"Di luar cakupan",
	"Selesai bila",
];

const WORKSPACES = [
	"apps/web",
	"apps/server",
	"packages/api",
	"packages/auth",
	"packages/db",
	"packages/storage",
	"packages/ui",
];
/** Folder yang isinya wajib dijelaskan satu per satu di dokumen struktur. */
const EXPLAINED = [
	"",
	".github",
	"apps",
	"apps/server",
	"apps/server/src",
	"apps/web",
	"apps/web/public",
	"apps/web/src",
	"deploy",
	"docs",
	"packages",
	"packages/api/src",
	"packages/db",
	"packages/db/src",
	"packages/ui",
	"packages/ui/src",
	"scripts",
	"tests",
];

function undocumented() {
	const found: string[] = [];
	const structure = read("docs/struktur-folder.md");
	for (const parent of EXPLAINED) {
		const children = new Set<string>();
		for (const path of files) {
			if (parent && !path.startsWith(`${parent}/`)) continue;
			const [name = "", ...rest] = path
				.slice(parent ? parent.length + 1 : 0)
				.split("/");
			// Di akar dan scripts, berkasnya ikut dijelaskan; di tempat lain cukup foldernya.
			if (rest.length || !parent || parent === "scripts")
				children.add(parent ? `${parent}/${name}` : name);
		}
		for (const child of children)
			if (!structure.includes(`\`${child}\``))
				found.push(`docs/struktur-folder.md: \`${child}\` belum dijelaskan`);
	}
	const commands = read("docs/perintah.md");
	for (const script of Object.keys(manifest.scripts))
		if (!commands.includes(`\`pnpm run ${script}\``))
			found.push(`docs/perintah.md: \`pnpm run ${script}\` belum dijelaskan`);
	for (const workspace of WORKSPACES) {
		const { scripts } = JSON.parse(read(`${workspace}/package.json`)) as {
			scripts: Record<string, string>;
		};
		const section =
			commands
				.split(/^### /m)
				.find((part) => part.startsWith(`\`${workspace}\``)) ?? "";
		for (const script of Object.keys(scripts))
			if (!section.includes(`\`${script}\``))
				found.push(
					`docs/perintah.md: skrip \`${script}\` di ${workspace} belum dijelaskan`,
				);
	}
	return found;
}

function documents() {
	const inDocs = readdirSync(join(root, "docs"), {
		recursive: true,
		encoding: "utf8",
	})
		.filter((path) => path.endsWith(".md"))
		.map((path) => `docs/${path.replaceAll("\\", "/")}`);
	return [
		"README.md",
		"AGENTS.md",
		"CONTEXT.md",
		"apps/web/AGENTS.md",
		"deploy/traefik/README.md",
		"tests/resora-loadtest/README.md",
		".agent/skills/README.md",
		".codex/skills/README.md",
		...inDocs,
	];
}

/** Jangkar judul seperti yang dibuat GitHub. */
function anchors(markdown: string) {
	return [...markdown.matchAll(/^#{1,6} (.+)$/gm)].map((match) =>
		(match[1] ?? "")
			.toLowerCase()
			.replace(/[^\p{L}\p{N}\s_-]/gu, "")
			.trim()
			.replace(/\s/g, "-"),
	);
}

/** Ikut git, jadi juga ada di klon baru dan CI. */
const tracked = (path: string) =>
	files.some((file) => file === path || file.startsWith(`${path}/`));

function problems() {
	const found = [...unmapped(), ...undocumented()];
	for (const name of Object.keys(docModules)) {
		const text = existsSync(join(root, prdPath(name)))
			? read(prdPath(name))
			: "";
		for (const section of PRD_SECTIONS)
			if (!text.includes(`\n## ${section}\n`))
				found.push(`${prdPath(name)}: bagian "${section}" tidak ada`);
	}
	for (const path of documents()) {
		// Blok yang ditulis alat lain merujuk isi paketnya sendiri.
		const text = read(path).replace(
			/<!-- BEGIN:[\s\S]*?<!-- END:[^>]*-->/g,
			"",
		);
		for (const [, link = ""] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
			if (/^[a-z]+:/.test(link)) continue;
			const [file = "", anchor] = link.split("#");
			const target = file
				? resolve(root, dirname(path), file)
				: join(root, path);
			if (!tracked(relative(root, target).replaceAll("\\", "/")))
				found.push(`${path}: tautan mati ${link}`);
			else if (
				anchor &&
				!anchors(readFileSync(target, "utf8")).includes(anchor)
			)
				found.push(`${path}: judul tidak ada ${link}`);
		}
		for (const [, file = ""] of text.matchAll(
			/`((?:apps|packages|docs|scripts|deploy|tests|\.github)\/[^`\s]+)`/g,
		))
			if (!/[*<{[]|\/\.env$/.test(file) && !tracked(file.replace(/\/$/, "")))
				found.push(`${path}: path tidak ada ${file}`);
		for (const [, script = ""] of text.matchAll(/pnpm run ([a-z][\w:-]*)/g))
			if (!manifest.scripts[script])
				found.push(`${path}: perintah tidak ada pnpm run ${script}`);
	}
	return found;
}

const stale: string[] = [];
function refresh(path: string, block: string) {
	const current = existsSync(join(root, path)) ? read(path) : "";
	if (!BLOCK.test(current)) {
		console.error(`${path} tidak ada atau kehilangan penanda OTOMATIS.`);
		process.exit(1);
	}
	const fresh = current.replace(BLOCK, () => block);
	if (fresh === current) return;
	stale.push(path);
	if (!checking) writeFileSync(join(root, path), fresh);
}

/** Modul yang kodenya berubah di git, tetapi tulisan tangan dokumennya belum. */
function unreviewed() {
	const changed = git("status", "--porcelain", "-z", "--untracked-files=all")
		.split("\0")
		.map((line) => line.replace(/^.. /, ""));
	const handwritten = (text: string) => text.replace(BLOCK, "");
	return Object.entries(docModules)
		.filter(
			([name, module]) =>
				changed.some((path) => ownsCode(module, path) && !isTest(path)) &&
				[prdPath(name), implementationPath(name)].every(
					(path) =>
						handwritten(git("show", `HEAD:${path}`)) ===
						handwritten(read(path)),
				),
		)
		.map(([name]) => name);
}

const checking = process.argv.includes("--check");
refresh("CONTEXT.md", generated());
for (const [name, module] of Object.entries(docModules))
	refresh(implementationPath(name), implementation(module));

if (checking) {
	const found = [
		...stale.map((path) => `${path} basi. Jalankan \`pnpm run context\`.`),
		...problems(),
	];
	if (found.length) {
		console.error(found.join("\n"));
		process.exit(1);
	}
	console.info(`Dokumen cocok dengan kode (${documents().length} berkas).`);
} else {
	console.info(
		stale.length
			? `Diperbarui: ${stale.join(", ")}`
			: "Bagian otomatis sudah terbaru.",
	);
	const modules = unreviewed();
	if (modules.length)
		console.info(
			`\nKodenya berubah, tetapi prd.md dan implementasi.md belum disentuh: ${modules.join(", ")}.\nBaca ulang keduanya; perbarui bila perilakunya ikut berubah.`,
		);
	console.info(`\n${git("status", "--short", "--branch").trimEnd()}`);
	console.info(`\n${git("log", "-5", "--format=%h %cs %s").trimEnd()}`);
}
process.exit(0);
