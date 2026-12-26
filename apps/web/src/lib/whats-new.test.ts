import { describe, expect, it } from "bun:test";
import paketAkar from "../../../../package.json";
import paketServer from "../../../server/package.json";
import paketWeb from "../../package.json";
import { type ResolvedAccess, resolveAccess } from "./rbac";
import { RILIS, TUR, VERSI_APP } from "./whats-new";

const sumber = await Bun.file(
	new URL("./whats-new.tsx", import.meta.url),
).text();

// Dibaca dari sumber supaya langkah yang dibatasi hak akses ikut terperiksa.
const semuaSejak = [...sumber.matchAll(/\bsejak:\s*([^,\n}]+)/g)].map((m) =>
	m[1].trim(),
);

describe("versi pesan pembaruan dan tur", () => {
	it("VERSI_APP sama dengan versi di package.json", () => {
		expect(VERSI_APP).toBe(paketAkar.version);
		expect(VERSI_APP).toBe(paketWeb.version);
		expect(VERSI_APP).toBe(paketServer.version);
		expect(RILIS.versi).toBe(VERSI_APP);
	});

	it("sejak tidak melebihi VERSI_APP", () => {
		// Kalau melebihi, langkahnya muncul terus walau sudah ditutup.
		const salah = semuaSejak.filter((nilai) => {
			if (nilai === "VERSI_APP") return false;
			const versi = /^["'](\d+\.\d+\.\d+)["']$/.exec(nilai)?.[1];
			return !versi || Bun.semver.order(versi, VERSI_APP) > 0;
		});
		expect(salah).toEqual([]);
	});
});

describe("pengenalan hak Dorm Team", () => {
	const akun = (isi: object) =>
		resolveAccess({ name: "Pengguna Uji", ...isi } as Parameters<
			typeof resolveAccess
		>[0]);
	const srGedung = akun({ actor: "SR", dtMemberScope: "OWN_BUILDING" });
	const hco = akun({
		actor: "SR",
		dtMemberScope: "OWN_BUILDING",
		canManageInternalEvents: true,
	});
	const pic = akun({ actor: "SR", dtMemberScope: "ALL" });
	const dt = akun({ actor: "DT", dtMemberScope: null });
	const superadmin = akun({
		actor: "SYSTEM_ADMIN",
		dtMemberScope: "ALL",
		canManageInternalEvents: true,
	});
	const semua = [srGedung, hco, pic, dt, superadmin];
	const melihatTur = (id: string) => (access: ResolvedAccess) =>
		Boolean(
			TUR.find((t) => t.id === id)
				?.langkah(access)
				.some(Boolean),
		);

	it("kartu pembaruan hanya untuk SR", () => {
		const kartu = RILIS.kartu.find((k) => k.id === "dt-gedung");
		expect(semua.map((a) => kartu?.boleh?.(a))).toEqual([
			true,
			true,
			true,
			false,
			false,
		]);
	});

	it("tur gedung untuk SR gedung, tur rekap untuk pengelola DT", () => {
		expect(semua.filter(melihatTur("dt-gedung"))).toEqual([srGedung, hco]);
		expect(semua.filter(melihatTur("kegiatan-rekap-dt"))).toEqual([pic]);
	});

	it("izin DT: kartu masing-masing untuk DT dan pengelolanya, tur untuk pengelola", () => {
		const melihatKartu = (id: string) =>
			semua.filter((a) => RILIS.kartu.find((k) => k.id === id)?.boleh?.(a));
		expect(melihatKartu("izin-dt")).toEqual([dt]);
		expect(melihatKartu("izin-dt-kelola")).toEqual([pic]);
		expect(semua.filter(melihatTur("kegiatan-izin-dt"))).toEqual([pic]);
	});
});
