import { expect, test } from "bun:test";
import {
	fetchGoogleSheetCsv,
	mapSheetTableToGformRows,
	parseCsvTable,
	parseGoogleSheetUrl,
} from "./penilaian-sheets.service";

test("parseGoogleSheetUrl allows only docs.google.com/spreadsheets/d/{id} and blocks SSRF targets", () => {
	const ok = parseGoogleSheetUrl(
		"https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit#gid=987654",
	);
	expect(ok.spreadsheetId).toBe("1AbCdEfGhIjKlMnOpQrStUvWxYz123456");
	expect(ok.sheetGid).toBe("987654");
	expect(ok.exportCsvUrl).toBe(
		"https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/export?format=csv&gid=987654",
	);

	const noGid = parseGoogleSheetUrl(
		"https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view",
	);
	expect(noGid.sheetGid).toBeNull();
	expect(noGid.exportCsvUrl).toBe(
		"https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/export?format=csv",
	);

	for (const badUrl of [
		"http://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit",
		"https://127.0.0.1/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit",
		"https://169.254.169.254/latest/meta-data",
		"https://evil.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit",
		"https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/edit",
		"not-a-url",
	]) {
		expect(() => parseGoogleSheetUrl(badUrl)).toThrow();
	}
});

test("parseCsvTable and mapSheetTableToGformRows handle quoted values and auto-detected q1..q10", () => {
	const csv = [
		"NIM Responden,NIM SR Target,q1,q2,q3,q4,q5,q6,q7,q8,q9,q10,Komentar",
		'"asus-01","1000000001",5,4,5,4,5,4,5,4,5,4,"Sangat ramah, membantu"',
	].join("\r\n");

	const table = parseCsvTable(csv);
	expect(table.headers).toHaveLength(13);
	expect(table.rows).toHaveLength(1);

	const mapped = mapSheetTableToGformRows({
		headers: table.headers,
		rows: table.rows,
		mapping: {
			respondentKeyColumn: "NIM Responden",
			respondentRoleColumn: null,
			defaultRespondentRole: "ASUS",
			targetNimColumn: "NIM SR Target",
			buildingCodeColumn: null,
			questionColumns: [],
			commentColumn: "Komentar",
		},
	});
	expect(mapped.questionCount).toBe(10);
	expect(mapped.rows[0]).toEqual({
		rowNumber: 2,
		respondentKey: "asus-01",
		respondentRole: "ASUS",
		targetNim: "1000000001",
		buildingCode: null,
		answers: [5, 4, 5, 4, 5, 4, 5, 4, 5, 4],
		comment: "Sangat ramah, membantu",
	});
});

test("fetchGoogleSheetCsv rejects redirects to non-Google hosts and HTML sign-in pages", async () => {
	const redirectToEvil = (async () =>
		new Response(null, {
			status: 302,
			headers: { location: "https://internal.evil.local/secret" },
		})) as unknown as typeof fetch;

	await expect(
		fetchGoogleSheetCsv(
			"https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/export?format=csv",
			redirectToEvil,
		),
	).rejects.toMatchObject({ message: "GOOGLE_SHEET_REDIRECT_NOT_ALLOWED" });

	const htmlLogin = (async () =>
		new Response("<!DOCTYPE html><html>Sign in</html>", {
			status: 200,
			headers: { "content-type": "text/html; charset=utf-8" },
		})) as unknown as typeof fetch;

	await expect(
		fetchGoogleSheetCsv(
			"https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/export?format=csv",
			htmlLogin,
		),
	).rejects.toMatchObject({ message: "GOOGLE_SHEET_NOT_PUBLIC_OR_ACCESSIBLE" });
});
