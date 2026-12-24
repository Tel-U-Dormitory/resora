import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createAuth } from "@resora/auth";
import { handlePasswordChangeRequest } from "@resora/auth/password-change-request";
import { account } from "@resora/db/schema/auth";
import {
	openScenario,
	photo,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";

describe.skipIf(!TEST_DB_URL)("Akun di database uji", () => {
	let s: Scenario;
	beforeAll(async () => {
		s = await openScenario("accounts");
	});
	afterAll(() => s?.close());
	const admin = () => s.as("superadmin").identity;
	const baru = {
		name: "Rani Baru",
		nim: "1202268801",
		email: "rani@uji.invalid",
		departmentCode: "HCO",
		positionCode: "ANGGOTA",
		buildingCode: "A",
	};
	async function salinan(userId: string) {
		const row = await admin().account({ userId });
		if (!row) throw new Error("Akun uji tidak ada");
		return {
			userId,
			name: row.name,
			email: row.email,
			departmentCode: row.departmentCode,
			positionCode: row.positionCode,
			buildingCode: row.buildingCode,
			isActive: row.isActive,
			expectedUpdatedAt: row.updatedAt.toISOString(),
		};
	}

	test("akun baru dibuat sekali; NIM, email, dan penugasan diperiksa", async () => {
		await admin().createAccount({ ...baru, periodId: s.periodId });
		for (const [ubah, message] of [
			[{ email: "lain@uji.invalid" }, "NIM_EXISTS"],
			[{ nim: "1202268802", email: "RANI@uji.invalid" }, "EMAIL_EXISTS"],
		] as const)
			await expect(
				admin().createAccount({ ...baru, ...ubah }),
			).rejects.toMatchObject({ message });
		const lain = { ...baru, nim: "1202268803", email: "lain@uji.invalid" };
		await expect(
			admin().createAccount({ ...lain, positionCode: "KETUM" }),
		).rejects.toMatchObject({ message: "INVALID_ORGANIZATION_ASSIGNMENT" });
		await expect(
			admin().createAccount({ ...lain, buildingCode: "TIDAK_ADA" }),
		).rejects.toMatchObject({
			message: "INVALID_OR_INACTIVE_ORGANIZATION_REFERENCE",
		});
		await expect(
			s.as("kadepHco").identity.createAccount(lain),
		).rejects.toMatchObject({ message: "SUPERADMIN_REQUIRED" });
	});

	test("daftar dicari, disaring, dan dibagi per halaman tanpa membocorkan sandi", async () => {
		const cari = await admin().listAccounts({ search: "rani" });
		expect(cari).toMatchObject({
			total: 1,
			accounts: [{ nim: baru.nim, tenureStatus: "ACTIVE" }],
		});
		expect(cari.accounts[0]).not.toHaveProperty("password");
		// Tanda % dan _ dicari apa adanya, bukan sebagai pola.
		expect((await admin().listAccounts({ search: "%" })).total).toBe(0);
		const satu = await admin().listAccounts({ pageSize: 1, page: 1 });
		const dua = await admin().listAccounts({ pageSize: 1, page: 2 });
		expect(satu.total).toBe(dua.total);
		expect(satu.accounts[0]?.userId).not.toBe(dua.accounts[0]?.userId);
		await expect(admin().listAccounts({ pageSize: 51 })).rejects.toMatchObject({
			code: "BAD_REQUEST",
		});
	});

	test("gedung anggota DT mengikuti keanggotaannya", async () => {
		const ubah = await salinan(s.ids.dt);
		expect(ubah.buildingCode).toBe("A");
		await admin().updateAccount({ ...ubah, buildingCode: "B" });
		expect(
			(await admin().listAccounts({ actor: "DT" })).accounts[0]?.buildingCode,
		).toBe("B");
	});

	test("anggota DT bisa mengganti password sementaranya sendiri", async () => {
		const userId = s.ids.dt;
		const username = (await s.as("dt").identity.myProfile()).username;
		await s.db.insert(account).values({
			id: `${userId}-credential`,
			accountId: userId,
			providerId: "credential",
			userId,
		});
		const { temporaryPassword } = await admin().resetAccountPassword({
			userId,
		});
		const auth = createAuth(s.authConfig, s.db);
		const kirim = (path: string, body: object, cookie = "") => {
			const request = new Request(
				`${s.authConfig.BETTER_AUTH_URL}/api/auth/${path}`,
				{
					method: "POST",
					headers: {
						origin: s.authConfig.CORS_ORIGIN,
						"content-type": "application/json",
						cookie,
					},
					body: JSON.stringify(body),
				},
			);
			return path === "change-password"
				? handlePasswordChangeRequest(s.authConfig, s.db, request)
				: auth.handler(request);
		};
		const masuk = await kirim("sign-in/username", {
			username,
			password: temporaryPassword,
		});
		expect(masuk.status).toBe(200);
		const cookie = masuk.headers
			.getSetCookie()
			.map((value) => value.split(";")[0])
			.join("; ");
		const ganti = (currentPassword: string) =>
			kirim(
				"change-password",
				{ currentPassword, newPassword: "SandiBaruUji2026" },
				cookie,
			);
		const salah = await ganti("SandiKeliru2026");
		expect(await salah.json()).toMatchObject({ code: "INVALID_PASSWORD" });
		expect((await ganti(temporaryPassword)).status).toBe(200);
		expect(
			(
				await kirim("sign-in/username", {
					username,
					password: "SandiBaruUji2026",
				})
			).status,
		).toBe(200);
	});

	test("perubahan dari layar lama ditolak", async () => {
		const lama = await salinan(s.ids.anggota);
		await admin().updateAccount({ ...lama, name: "Andi Berubah" });
		await expect(
			admin().updateAccount({ ...lama, name: "Tertinggal" }),
		).rejects.toMatchObject({ code: "CONFLICT" });
		expect((await salinan(s.ids.anggota)).name).toBe("Andi Berubah");
	});

	test("foto profil sendiri tersimpan, dibagikan menurut nama, dan bisa dihapus", async () => {
		const saya = s.as("kadepRnd").identity;
		await saya.changePhoto({ foto: await photo() });
		expect((await saya.myProfile()).foto).toContain("https://");
		expect(await s.as("ketum").identity.profilePhotos()).toHaveProperty(
			s.nameOf("kadepRnd"),
		);
		await expect(
			saya.changePhoto({ foto: "data:image/png;base64,AAAA" }),
		).rejects.toMatchObject({ message: "FOTO_TIDAK_VALID" });
		await saya.changePhoto({ foto: null });
		expect((await saya.myProfile()).foto).toBeNull();
		expect(s.files.size).toBe(0);
	});

	test("QR identitas bisa diperiksa tanpa login dan tidak memuat NIM atau email", async () => {
		const { kodeIdentitas } = await s.as("anggotaB").identity.myProfile();
		const kartu = await s.visitor.identity.verifyCard({
			kode: kodeIdentitas ?? "",
		});
		expect(kartu).toMatchObject({ name: s.nameOf("anggotaB"), isActive: true });
		expect(JSON.stringify(kartu)).not.toMatch(/1202269|@uji/);
		expect(
			await s.visitor.identity.verifyCard({ kode: `${kodeIdentitas}x` }),
		).toBeNull();
		expect(
			(await s.as("ditmawa").identity.myProfile()).kodeIdentitas,
		).toBeNull();
	});

	test("akun yang diarsipkan langsung kehilangan akses", async () => {
		const { userId, expectedUpdatedAt } = await salinan(s.ids.anggotaB);
		await admin().archiveAccount({ userId, expectedUpdatedAt });
		await expect(s.as("anggotaB").identity.myProfile()).rejects.toMatchObject({
			code: "UNAUTHORIZED",
		});
	});
});
