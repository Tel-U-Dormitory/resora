import { describe, expect, it } from "bun:test";
import {
	berkasAplikasi,
	naikkan,
	refMenujuMain,
	tertinggi,
	tingkatCommit,
} from "./check-version";

describe("tingkat kenaikan versi", () => {
	it("dibaca dari pesan commit", () => {
		expect(tingkatCommit("feat(web): kartu baru")).toBe("fitur");
		expect(tingkatCommit("fix: salah hitung")).toBe("perbaikan");
		expect(tingkatCommit("rapikan layar")).toBe("perbaikan");
		expect(tingkatCommit("feat(api)!: ganti kontrak")).toBe("besar");
		expect(tingkatCommit("fix: x\n\nBREAKING CHANGE: y")).toBe("besar");
	});

	it("mengikuti perubahan terbesar dan mengembalikan angka di kanannya ke 0", () => {
		expect(tertinggi(["perbaikan", "fitur", "perbaikan"])).toBe("fitur");
		expect(tertinggi([])).toBeUndefined();
		expect(naikkan("3.1.4", "perbaikan")).toBe("3.1.5");
		expect(naikkan("3.9.4", "fitur")).toBe("3.10.0");
		expect(naikkan("3.1.4", "besar")).toBe("4.0.0");
	});

	it("hanya menghitung kode aplikasi", () => {
		expect(berkasAplikasi("apps/web/src/app/page.tsx")).toBe(true);
		expect(berkasAplikasi("apps/web/src/lib/a.test.ts")).toBe(false);
		expect(berkasAplikasi("docs/README.md")).toBe(false);
		expect(berkasAplikasi("scripts/context.ts")).toBe(false);
	});
});

describe("perintah yang memasukkan kode ke main", () => {
	const pr = (base: string) => () => ({ base, head: "origin/staging" });
	const cek = (perintah: string, cabang = "fitur/x", base = "dev") =>
		refMenujuMain(perintah, cabang, pr(base));

	it("dikenali beserta asalnya", () => {
		expect(cek("git push origin main")).toBe("main");
		expect(cek("git push origin HEAD:main")).toBe("fitur/x");
		expect(cek("git push", "main")).toBe("main");
		expect(cek("git merge --no-ff staging", "main")).toBe("staging");
		expect(cek("cd a && gh pr create --base main --head staging")).toBe(
			"staging",
		);
		expect(cek("gh pr create -B main")).toBe("fitur/x");
		expect(cek("gh pr merge 12 --merge", "dev", "main")).toBe("origin/staging");
	});

	it("tidak menahan pekerjaan lain", () => {
		expect(cek("git push -u origin fitur/x")).toBeNull();
		expect(cek("git push origin v3.0.0", "main")).toBeNull();
		expect(cek("gh pr create --base dev")).toBeNull();
		expect(cek("gh pr merge 12")).toBeNull();
		expect(cek("git merge origin/main")).toBeNull();
		expect(cek("git log origin/main")).toBeNull();
	});
});
