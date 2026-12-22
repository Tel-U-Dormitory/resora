import { describe, expect, it } from "bun:test";
import { matchesSearch } from "./text-search";

describe("matchesSearch", () => {
	it("cocok untuk query kosong", () => {
		expect(matchesSearch("  ", ["Raka"])).toBe(true);
	});
	it("mengabaikan huruf besar-kecil dan urutan kata lintas kolom", () => {
		expect(matchesSearch("adaptif raka", ["Raka Pratama", "ADAPTIF"])).toBe(
			true,
		);
	});
	it("menuntut semua kata cocok dan aman untuk kolom kosong", () => {
		expect(matchesSearch("raka hco", ["Raka", null, undefined])).toBe(false);
	});
});
