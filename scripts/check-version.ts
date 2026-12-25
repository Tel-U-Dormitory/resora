/**
 * Memastikan nomor versi sudah naik sesuai pekerjaan sejak rilis terakhir.
 *
 *   pnpm run check:version     menolak bila versi perlu dinaikkan
 *   --hook-selesai             hook Stop: mengingatkan agent sekali per keadaan
 *   --hook-perintah            hook PreToolUse: menahan perintah yang memasukkan kode ke `main`
 *
 * Aturannya ada di docs/deployment.md#versi.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type Tingkat = "perbaikan" | "fitur" | "besar";

const root = fileURLToPath(new URL("../", import.meta.url));
const URUTAN: Tingkat[] = ["perbaikan", "fitur", "besar"];

/** Hanya kode aplikasi yang menaikkan versi; dokumen, tes, dan alat repo tidak. */
export const berkasAplikasi = (path: string) =>
	/^(apps|packages)\//.test(path) &&
	!/\.(md|test\.tsx?|stories\.tsx?)$|\/tests?\//.test(path);

/** Judul commit tidak wajib berformat, jadi yang tidak dikenali dianggap perbaikan. */
export function tingkatCommit(pesan: string): Tingkat {
	if (/^\w+(\([^)]*\))?!:/.test(pesan) || /^BREAKING[ -]CHANGE:/m.test(pesan))
		return "besar";
	return /^feat(\([^)]*\))?:/.test(pesan) ? "fitur" : "perbaikan";
}

export const tertinggi = (semua: Tingkat[]) =>
	URUTAN.findLast((tingkat) => semua.includes(tingkat));

export function naikkan(versi: string, tingkat: Tingkat) {
	const [besar = 0, fitur = 0, perbaikan = 0] = versi.split(".").map(Number);
	if (tingkat === "besar") return `${besar + 1}.0.0`;
	if (tingkat === "fitur") return `${besar}.${fitur + 1}.0`;
	return `${besar}.${fitur}.${perbaikan + 1}`;
}

/** Ref yang akan masuk ke `main` lewat perintah ini, atau null bila bukan perintah semacam itu. */
export function refMenujuMain(
	perintah: string,
	cabang: string,
	bacaPr: (nomor: string) => { base: string; head: string } | null,
): string | null {
	for (const bagian of perintah.split(/&&|\|\||[;|\n]/)) {
		const kata = bagian
			.trim()
			.split(/\s+/)
			.map((k) => k.replace(/^["']|["']$/g, ""));
		const opsi = (...nama: string[]) => {
			for (const [i, k] of kata.entries()) {
				if (nama.includes(k)) return kata[i + 1];
				const awalan = nama.find((n) => k.startsWith(`${n}=`));
				if (awalan) return k.slice(awalan.length + 1);
			}
		};
		const gh = kata.findIndex((k) => k === "gh" || k.endsWith("/gh"));
		if (gh >= 0 && kata[gh + 1] === "pr") {
			const aksi = kata[gh + 2];
			if (aksi === "create" && opsi("--base", "-B") === "main")
				return opsi("--head", "-H") ?? cabang;
			if (aksi === "merge") {
				const nomor = kata.slice(gh + 3).find((k) => !k.startsWith("-"));
				const pr = bacaPr(nomor ?? "");
				if (pr?.base === "main") return pr.head;
			}
			continue;
		}
		const git = kata.findIndex((k) => k === "git" || k.endsWith("/git"));
		if (git < 0) continue;
		const push = kata.indexOf("push", git);
		if (push >= 0) {
			const [, ...tujuan] = kata
				.slice(push + 1)
				.filter((k) => !k.startsWith("-"));
			if (!tujuan.length && cabang === "main") return "main";
			for (const t of tujuan) {
				const [asal = "", ke = asal] = t.replace(/^\+/, "").split(":");
				if (ke.replace(/^refs\/heads\//, "") === "main" && asal)
					return asal === "HEAD" ? cabang : asal;
			}
		}
		const merge = kata.indexOf("merge", git);
		if (merge >= 0 && cabang === "main") {
			const asal = kata.slice(merge + 1).find((k) => !k.startsWith("-"));
			if (asal) return asal;
		}
	}
	return null;
}

function git(...args: string[]) {
	const hasil = Bun.spawnSync(["git", ...args], { cwd: root });
	return hasil.success ? hasil.stdout.toString().trim() : null;
}

const versiDi = (ref: string): string | null => {
	const isi = git("show", `${ref}:package.json`);
	return isi ? (JSON.parse(isi).version ?? null) : null;
};

/** Rilis terakhir: tag tertinggi, atau isi `main` bila tag-nya belum dibuat. */
function rilisTerakhir() {
	const tag = git("tag", "--list", "v*", "--sort=-v:refname")
		?.split("\n")
		.find((nama) => /^v\d+\.\d+\.\d+$/.test(nama));
	const main = versiDi("origin/main");
	if (main && (!tag || Bun.semver.order(main, tag.slice(1)) > 0))
		return { versi: main, ref: "origin/main", tanpaTag: true };
	return tag ? { versi: tag.slice(1), ref: tag, tanpaTag: false } : null;
}

/** Tanpa ref, yang dinilai adalah folder kerja termasuk perubahan yang belum di-commit. */
function periksa(ref?: string) {
	const rilis = rilisTerakhir();
	if (!rilis) return null;
	const versi = ref
		? versiDi(ref)
		: JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
	if (!versi) return null;

	const log = git(
		"log",
		"--no-merges",
		"--name-only",
		"--format=%x1e%B%x1f",
		`${rilis.ref}..${ref ?? "HEAD"}`,
	);
	const tingkat = (log ?? "")
		.split("\x1e")
		.map((catatan) => catatan.split("\x1f"))
		.filter(([, berkas = ""]) => berkas.split("\n").some(berkasAplikasi))
		.map(([pesan = ""]) => tingkatCommit(pesan.trim()));
	const belumCommit = ref
		? []
		: [
				git("diff", "--name-only", "HEAD"),
				git("ls-files", "--others", "--exclude-standard"),
			].flatMap((daftar) => daftar?.split("\n") ?? []);
	if (belumCommit.some(berkasAplikasi)) tingkat.push("perbaikan");

	const butuh = tertinggi(tingkat);
	if (!butuh) return null;
	const minimal = naikkan(rilis.versi, butuh);
	if (Bun.semver.order(versi, minimal) >= 0) return null;
	const tag = rilis.tanpaTag
		? ` Tag v${rilis.versi} juga belum ada; tanyakan pemilik proyek.`
		: "";
	return {
		minimal,
		pesan: `Versi RESORA perlu dinaikkan: rilis terakhir ${rilis.versi}, sekarang ${versi}, dan pekerjaan sejak itu minimal tingkat "${butuh}", jadi paling rendah ${minimal}. Bila ada fitur atau alur baru, atau perubahan yang tidak cocok dengan cara lama, naikkan lebih tinggi. Ikuti docs/deployment.md#versi: samakan package.json akar, apps/web, apps/server, dan VERSI_APP, lalu jalankan pnpm run context.${tag}`,
	};
}

const cabangSekarang = () => git("branch", "--show-current") || "HEAD";

function bacaPr(nomor: string) {
	const hasil = Bun.spawnSync(
		[
			"gh",
			"pr",
			"view",
			...(nomor ? [nomor] : []),
			"--json",
			"baseRefName,headRefName",
		],
		{ cwd: root, timeout: 8000 },
	);
	if (!hasil.success) return null;
	const pr = JSON.parse(hasil.stdout.toString());
	return { base: pr.baseRefName, head: `origin/${pr.headRefName}` };
}

async function hookSelesai() {
	const masukan = await Bun.stdin.json();
	if (masukan.stop_hook_active) return;
	const hasil = periksa();
	const catatan = resolve(
		root,
		git("rev-parse", "--git-path", "resora-versi-diingatkan") ?? "",
	);
	// Diingat per cabang dan versi, supaya tanya jawab biasa tidak ditahan berulang.
	const keadaan = hasil ? `${cabangSekarang()} ${hasil.minimal}` : "";
	const terakhir = existsSync(catatan) ? readFileSync(catatan, "utf8") : "";
	if (keadaan !== terakhir) writeFileSync(catatan, keadaan);
	if (hasil && keadaan !== terakhir)
		console.log(
			JSON.stringify({
				decision: "block",
				reason: `${hasil.pesan} Bila pekerjaannya belum selesai atau pemilik proyek meminta versinya dibiarkan, cukup sebutkan di laporan.`,
			}),
		);
}

async function hookPerintah() {
	const masukan = await Bun.stdin.json();
	const ref = refMenujuMain(
		masukan.tool_input?.command ?? "",
		cabangSekarang(),
		bacaPr,
	);
	const hasil = ref && periksa(ref);
	if (hasil)
		console.log(
			JSON.stringify({
				hookSpecificOutput: {
					hookEventName: "PreToolUse",
					permissionDecision: "deny",
					permissionDecisionReason: `Belum boleh masuk main. ${hasil.pesan}`,
				},
			}),
		);
}

if (import.meta.main) {
	if (process.argv.includes("--hook-selesai")) await hookSelesai();
	else if (process.argv.includes("--hook-perintah")) await hookPerintah();
	else {
		const hasil = periksa();
		if (hasil) {
			console.error(hasil.pesan);
			process.exit(1);
		}
		console.info(
			"Nomor versi sudah sesuai dengan pekerjaan sejak rilis terakhir.",
		);
	}
}
