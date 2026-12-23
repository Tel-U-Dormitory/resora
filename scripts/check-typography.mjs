#!/usr/bin/env node
// Pagar tipografi RESORA: semua teks memakai kelas peran .rs-text-<peran>
// (packages/ui/src/styles/globals.css). File ini menolak penimpaan ukuran/bobot
// di halaman supaya fitur baru tidak membuat skala tipografi sendiri.
// Jalankan: pnpm check:type
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

process.chdir(join(dirname(fileURLToPath(import.meta.url)), ".."));

const ROOTS = ["apps/web/src", "packages/ui/src"];
const SKIP =
	/(node_modules|\.next|storybook-static|storybook-screenshots|\.test\.tsx?$)/;
const ALLOWED_CSS = new Set([
	"packages/ui/src/styles/tokens.css",
	"packages/ui/src/styles/globals.css",
]);
const RULES = [
	[
		/\bfont-(?:thin|extralight|light|normal|medium|semibold|bold|extrabold|black)\b/,
		"bobot sudah di kelas .rs-text-<peran>; pakai <strong> untuk penekanan di dalam kalimat",
	],
	[
		/\bfont-(?:mono|serif)\b/,
		"Plus Jakarta Sans adalah satu-satunya font RESORA",
	],
	[
		/\btext-(?:xs|sm|base|lg|[2-9]?xl)\b/,
		"ukuran Tailwind; pakai .rs-text-<peran>",
	],
	[/\btext-\[(?:\d|length:)/, "ukuran manual; pakai .rs-text-<peran>"],
	[
		/\b(?:tracking|leading)-(?:tighter|tight|snug|normal|relaxed|loose|wide|wider|widest|none|\[|[0-9]+)/,
		"tracking/leading sudah di kelas peran",
	],
	[
		/\b(?:fontSize|fontWeight|lineHeight|letterSpacing|fontFamily)\s*:/,
		"style inline; pakai .rs-text-<peran>",
	],
	[
		/\brs-text-(?:display|title-[123]|headline|callout|subhead|footnote)\b/,
		"kelas lama; lihat tabel peran di 05-Visual-Design-Specification.md",
	],
];
const CSS_RULES = [
	[
		/\b(?:font-size|font-weight|font-family|line-height|letter-spacing)\s*:/i,
		"tipografi CSS wajib berada di tokens.css / globals.css",
	],
];

const files = [];
const walk = (dir) => {
	for (const name of readdirSync(dir)) {
		const p = join(dir, name);
		if (SKIP.test(p)) continue;
		if (statSync(p).isDirectory()) walk(p);
		else if (/\.(?:tsx?|css)$/.test(name)) files.push(p);
	}
};
for (const r of ROOTS) walk(r);

let bad = 0;
for (const f of files) {
	const rel = relative(".", f).replaceAll("\\", "/");
	if (ALLOWED_CSS.has(rel)) continue;
	const isCss = rel.endsWith(".css");
	const rules = isCss ? CSS_RULES : RULES;
	const lines = readFileSync(f, "utf8").split("\n");
	lines.forEach((line, i) => {
		if (
			/type-exception/.test(lines[i - 1] ?? "") ||
			/type-exception/.test(line)
		)
			return;
		const trimmed = line.trim();
		if (
			trimmed.startsWith("//") ||
			trimmed.startsWith("/*") ||
			trimmed.startsWith("*")
		)
			return;
		for (const [re, why] of rules) {
			const m = line.match(re);
			if (m) {
				bad++;
				console.log(`${rel}:${i + 1}  ${m[0]}  → ${why}`);
			}
		}
		if (!isCss) {
			const cur = line.match(/\brs-text-(chip|menu)-current\b/);
			if (cur) {
				const base = `rs-text-${cur[1]}`;
				const hasBaseOnLine = new RegExp(`\\b${base}\\b`).test(line);
				const prevChunk = lines.slice(Math.max(0, i - 8), i).join("\n");
				const inCnWithBase =
					/\bcn\(/.test(prevChunk) &&
					new RegExp(`\\b${base}\\b`).test(prevChunk);
				if (!hasBaseOnLine && !inCnWithBase) {
					bad++;
					console.log(
						`${rel}:${i + 1}  ${cur[0]}  → wajib dipasangkan dengan ${base} (modifier hanya mengubah font-weight)`,
					);
				}
			}
		}
	});
}
if (bad) {
	console.log(`\n${bad} pelanggaran tipografi.`);
	process.exit(1);
}
console.log(`Tipografi konsisten (${files.length} file).`);
