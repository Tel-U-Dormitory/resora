import { describe, expect, it } from "bun:test";
import paketAkar from "../../../../package.json";
import paketServer from "../../../server/package.json";
import paketWeb from "../../package.json";
import { RILIS, VERSI_APP } from "./whats-new";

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
