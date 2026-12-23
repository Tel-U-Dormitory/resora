import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(currentDir, "..");
const uiPkg = resolve(webRoot, "../../packages/ui/package.json");
const requireFromUi = createRequire(uiPkg);
const { chromium } = requireFromUi("playwright");

function resolveChromiumExecutable() {
	const defaultPath = chromium.executablePath();
	if (existsSync(defaultPath)) return defaultPath;
	const cacheDir = join(homedir(), ".cache", "ms-playwright");
	if (existsSync(cacheDir)) {
		const dirs = readdirSync(cacheDir)
			.filter((d) => d.startsWith("chromium-"))
			.sort()
			.reverse();
		for (const dir of dirs) {
			const candidate = join(cacheDir, dir, "chrome-linux64", "chrome");
			if (existsSync(candidate)) return candidate;
		}
	}
	return undefined;
}

function makeSession(overrides) {
	const base = {
		userId: "u-test",
		name: overrides.name ?? "Pengguna Uji",
		mustChangePassword: false,
		requiresPasswordChange: false,
		departmentCode: null,
		positionCode: null,
		buildingId: null,
		dtMembership: null,
		canAccessPenilaianWorkspace: false,
		canManageInternalEvents: false,
		canManageBroadcast: false,
		canManageCommittee: false,
		canManageEventScoring: false,
		canReadAttendancePoints: false,
		canManageInternalAttendanceManually: false,
		canOperateGeneralActivity: false,
		canManageDt: false,
		canManageCms: false,
		canSubmitAspiration: false,
		canManageAspiration: false,
		canAccessDailyLog: false,
		canWriteDailyLog: false,
		canOverseeDailyLog: false,
		isSuperadmin: false,
	};
	if (overrides.actor === "SYSTEM_ADMIN") {
		return { ...base, username: "superadmin", ...overrides };
	}
	return { ...base, nim: "1202220001", ...overrides };
}

const ROLE_CASES = [
	{
		label: "SR dasar",
		session: makeSession({
			actor: "SR",
			name: "Alya SR",
			departmentCode: "SOSIAL",
			positionCode: "ANGGOTA",
			canSubmitAspiration: true,
			canAccessDailyLog: true,
			canWriteDailyLog: true,
		}),
		homePath: "/beranda",
		expectedTabs: ["Beranda", "Kegiatan", "Layanan", "Saya"],
		hasQuickMenu: true,
		expectedQuickItems: [
			"Scan",
			"Lapor pelanggaran",
			"Tulis berita acara",
			"Ajukan izin",
		],
		allowedRoutes: ["/beranda", "/scan", "/penilaian", "/saya"],
		forbiddenRoutes: [
			"/penilaian/kelola",
			"/dt",
			"/cms",
			"/admin/akun",
			"/ditmawa",
		],
		hasIdCardOnSaya: true,
	},
	{
		label: "SR KADEP",
		session: makeSession({
			actor: "SR",
			name: "Bima KADEP",
			departmentCode: "SOSIAL",
			positionCode: "KADEP",
			canAccessPenilaianWorkspace: true,
			canManageBroadcast: true,
			canSubmitAspiration: true,
			canAccessDailyLog: true,
			canWriteDailyLog: true,
			canOverseeDailyLog: true,
		}),
		homePath: "/beranda",
		expectedTabs: ["Beranda", "Kegiatan", "Layanan", "Saya"],
		hasQuickMenu: true,
		expectedQuickItems: [
			"Scan",
			"Lapor pelanggaran",
			"Tulis berita acara",
			"Buat pengumuman",
		],
		allowedRoutes: ["/beranda", "/scan", "/penilaian", "/pengumuman"],
		forbiddenRoutes: ["/penilaian/kelola", "/dt", "/cms", "/admin/akun"],
		hasIdCardOnSaya: true,
	},
	{
		label: "SR INTI",
		session: makeSession({
			actor: "SR",
			name: "Citra INTI",
			departmentCode: "INTI",
			positionCode: "KETUM",
			canAccessPenilaianWorkspace: true,
			canManageBroadcast: true,
			canSubmitAspiration: true,
			canAccessDailyLog: true,
			canWriteDailyLog: true,
			canOverseeDailyLog: true,
		}),
		homePath: "/beranda",
		expectedTabs: ["Beranda", "Kegiatan", "Layanan", "Saya"],
		hasQuickMenu: true,
		expectedQuickItems: [
			"Scan",
			"Lapor pelanggaran",
			"Tulis berita acara",
			"Buat pengumuman",
		],
		allowedRoutes: ["/beranda", "/scan", "/berita-acara", "/pengumuman"],
		forbiddenRoutes: ["/penilaian/kelola", "/dt", "/cms", "/admin/akun"],
		hasIdCardOnSaya: true,
	},
	{
		label: "SR HCO",
		session: makeSession({
			actor: "SR",
			name: "Dina HCO",
			departmentCode: "HCO",
			positionCode: "ANGGOTA",
			canAccessPenilaianWorkspace: true,
			canManageInternalEvents: true,
			canManageCommittee: true,
			canReadAttendancePoints: true,
			canSubmitAspiration: true,
			canManageAspiration: true,
			canAccessDailyLog: true,
			canWriteDailyLog: true,
		}),
		homePath: "/beranda",
		expectedTabs: ["Beranda", "Kegiatan", "Layanan", "Saya"],
		hasQuickMenu: true,
		expectedQuickItems: [
			"Scan",
			"Buat kegiatan",
			"Tulis berita acara",
			"Ajukan izin",
		],
		allowedRoutes: [
			"/beranda",
			"/scan",
			"/penilaian/kelola",
			"/penilaian/formulir",
		],
		forbiddenRoutes: ["/dt", "/cms", "/admin/akun", "/ditmawa"],
		hasIdCardOnSaya: true,
	},
	{
		label: "SR ADAPTIF",
		session: makeSession({
			actor: "SR",
			name: "Eko ADAPTIF",
			departmentCode: "ADAPTIF",
			positionCode: "ANGGOTA",
			canOperateGeneralActivity: true,
			canManageDt: true,
			canSubmitAspiration: true,
			canAccessDailyLog: true,
			canWriteDailyLog: true,
		}),
		homePath: "/beranda",
		expectedTabs: ["Beranda", "Kegiatan", "Layanan", "Saya"],
		hasQuickMenu: true,
		expectedQuickItems: [
			"Scan",
			"Buat kegiatan",
			"Tulis berita acara",
			"Ajukan izin",
		],
		allowedRoutes: ["/beranda", "/scan", "/dt"],
		forbiddenRoutes: ["/cms", "/penilaian/kelola", "/admin/akun", "/ditmawa"],
		hasIdCardOnSaya: true,
	},
	{
		label: "SR MEDIA",
		session: makeSession({
			actor: "SR",
			name: "Fani MEDIA",
			departmentCode: "MEDIA",
			positionCode: "ANGGOTA",
			canManageCms: true,
			canSubmitAspiration: true,
			canAccessDailyLog: true,
			canWriteDailyLog: true,
		}),
		homePath: "/beranda",
		expectedTabs: ["Beranda", "Kegiatan", "Layanan", "Saya"],
		hasQuickMenu: true,
		expectedQuickItems: [
			"Scan",
			"Lapor pelanggaran",
			"Tulis berita acara",
			"Ajukan izin",
		],
		allowedRoutes: ["/beranda", "/scan", "/cms"],
		forbiddenRoutes: ["/dt", "/penilaian/kelola", "/admin/akun", "/ditmawa"],
		hasIdCardOnSaya: true,
	},
	{
		label: "DT",
		session: makeSession({
			actor: "DT",
			name: "Gilang DT",
			canSubmitAspiration: true,
		}),
		homePath: "/beranda",
		expectedTabs: ["Beranda", "Kegiatan", "Aspirasi", "Saya"],
		hasQuickMenu: true,
		expectedQuickItems: ["Scan", "Kirim aspirasi"],
		allowedRoutes: ["/beranda", "/scan", "/kegiatan", "/aspirasi", "/saya"],
		forbiddenRoutes: ["/penilaian", "/layanan", "/dt", "/cms", "/admin/akun"],
		hasIdCardOnSaya: true,
	},
	{
		label: "DITMAWA",
		session: makeSession({
			actor: "DITMAWA",
			name: "Hana Ditmawa",
		}),
		homePath: "/ditmawa",
		expectedTabs: ["Ringkasan", "Kegiatan", "Penilaian", "Saya"],
		hasQuickMenu: false,
		expectedQuickItems: [],
		allowedRoutes: ["/ditmawa", "/saya"],
		forbiddenRoutes: ["/beranda", "/scan", "/penilaian", "/admin/akun"],
		hasIdCardOnSaya: false,
	},
	{
		label: "SUPERADMIN",
		session: makeSession({
			actor: "SYSTEM_ADMIN",
			name: "Admin Sistem",
			isSuperadmin: true,
			canAccessPenilaianWorkspace: true,
			canManageInternalEvents: true,
			canManageBroadcast: true,
			canManageCommittee: true,
			canManageEventScoring: true,
			canReadAttendancePoints: true,
			canManageInternalAttendanceManually: true,
			canOperateGeneralActivity: true,
			canManageDt: true,
			canManageCms: true,
			canManageAspiration: true,
			canAccessDailyLog: true,
			canOverseeDailyLog: true,
		}),
		homePath: "/beranda",
		expectedTabs: ["Beranda", "Layanan", "Admin", "Saya"],
		hasQuickMenu: false,
		expectedQuickItems: [],
		allowedRoutes: [
			"/beranda",
			"/admin/akun",
			"/penilaian/kelola",
			"/dt",
			"/cms",
			"/saya",
		],
		forbiddenRoutes: ["/scan", "/ditmawa"],
		hasIdCardOnSaya: false,
	},
];

async function waitForServer(url, retries = 30) {
	for (let i = 0; i < retries; i += 1) {
		try {
			const res = await fetch(url);
			if (res.status < 500) return;
		} catch {
			// wait
		}
		await new Promise((r) => setTimeout(r, 300));
	}
	throw new Error(`Timed out waiting for web server at ${url}`);
}

function assert(condition, message) {
	if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

async function mockSession(page, session) {
	await page.route("**/trpc/identity.session*", async (route) => {
		const body = `${JSON.stringify({ 0: [[{ result: { data: session } }]] })}\n`;
		await route.fulfill({
			status: 200,
			contentType: "application/json",
			body,
		});
	});
}

async function main() {
	const port = 3211;
	const baseUrl = `http://127.0.0.1:${port}`;
	const nextBin = join(webRoot, "node_modules/.bin/next");
	if (!existsSync(join(webRoot, ".next/BUILD_ID"))) {
		throw new Error("apps/web/.next build missing. Run build first.");
	}

	const serverProc = spawn(
		nextBin,
		["start", "--port", String(port), "--hostname", "127.0.0.1"],
		{
			cwd: webRoot,
			env: {
				...process.env,
				NEXT_PUBLIC_SERVER_URL: baseUrl,
			},
			stdio: "ignore",
		},
	);

	const browser = await chromium.launch({
		headless: true,
		executablePath: resolveChromiumExecutable(),
	});

	try {
		await waitForServer(`${baseUrl}/masuk`);

		// 1. Unauthenticated redirect check
		const anonContext = await browser.newContext({
			viewport: { width: 375, height: 812 },
		});
		const anonPage = await anonContext.newPage();
		anonPage.on("pageerror", (err) => console.error("ANON PAGEERROR:", err));
		await mockSession(anonPage, null);
		await anonPage.goto(`${baseUrl}/beranda`, {
			waitUntil: "domcontentloaded",
		});
		await anonPage.waitForSelector('button[type="submit"]', { timeout: 10000 });
		assert(
			anonPage.url().includes("/masuk"),
			`Unauthenticated user should be redirected to /masuk, got ${anonPage.url()}`,
		);
		await anonContext.close();
		console.info("✓ Unauthenticated redirect to /masuk passed");

		// 2. Per-role & per-SR-position tests
		for (const roleCase of ROLE_CASES) {
			const context = await browser.newContext({
				viewport: { width: 375, height: 812 },
			});
			const page = await context.newPage();
			await mockSession(page, roleCase.session);

			// Open home & verify mobile 4-tab bottom nav + Menu cepat
			await page.goto(`${baseUrl}${roleCase.homePath}`, {
				waitUntil: "networkidle",
			});
			const nav = page.locator('nav[aria-label="Navigasi mobile"]');
			await nav.waitFor({ state: "visible", timeout: 10000 });

			const tabLabels = await nav
				.locator("div.rs-glass-nav button")
				.allInnerTexts();
			assert(
				JSON.stringify(tabLabels) === JSON.stringify(roleCase.expectedTabs),
				`${roleCase.label}: expected bottom tabs ${JSON.stringify(roleCase.expectedTabs)}, got ${JSON.stringify(tabLabels)}`,
			);

			const quickBtn = page.locator('button[aria-label="Menu cepat"]');
			const quickCount = await quickBtn.count();
			if (roleCase.hasQuickMenu) {
				assert(
					quickCount === 1,
					`${roleCase.label}: expected Menu cepat button`,
				);
				await quickBtn.click();
				const menuItems = await page
					.locator('[role="menu"][aria-label="Menu cepat"] [role="menuitem"]')
					.allInnerTexts();
				const expectedWithManage = [
					...roleCase.expectedQuickItems,
					"Atur menu",
				];
				assert(
					JSON.stringify(menuItems) === JSON.stringify(expectedWithManage),
					`${roleCase.label}: expected quick items ${JSON.stringify(expectedWithManage)}, got ${JSON.stringify(menuItems)}`,
				);
				await page.keyboard.press("Escape");
			} else {
				assert(
					quickCount === 0,
					`${roleCase.label}: MUST NOT show Menu cepat button (found ${quickCount})`,
				);
			}

			// Verify allowed routes open without forbidden-view
			for (const route of roleCase.allowedRoutes) {
				await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
				await page.waitForSelector("main", { timeout: 10000 });
				const forbiddenCount = await page
					.locator('[data-testid="forbidden-view"]')
					.count();
				assert(
					forbiddenCount === 0,
					`${roleCase.label}: allowed route ${route} showed forbidden-view`,
				);
			}

			// Verify /saya ID card visibility matches matrix
			await page.goto(`${baseUrl}/saya`, { waitUntil: "networkidle" });
			const idCardCount = await page
				.locator('[data-testid="saya-id-card"]')
				.count();
			assert(
				idCardCount > 0 === roleCase.hasIdCardOnSaya,
				`${roleCase.label}: expected saya-id-card=${roleCase.hasIdCardOnSaya}, got ${idCardCount}`,
			);

			// Verify direct URL access to forbidden routes is denied
			for (const route of roleCase.forbiddenRoutes) {
				await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
				await page
					.locator('[data-testid="forbidden-view"]')
					.waitFor({ state: "visible", timeout: 10000 });
			}

			await context.close();
			console.info(
				`✓ ${roleCase.label}: tabs, Menu cepat (${roleCase.expectedQuickItems.length}), ${roleCase.allowedRoutes.length} allowed, ${roleCase.forbiddenRoutes.length} forbidden passed`,
			);
		}

		console.info(
			`ALL PLAYWRIGHT RBAC TESTS PASSED (${ROLE_CASES.length} roles/positions + unauthenticated).`,
		);
	} finally {
		await browser.close();
		serverProc.kill("SIGTERM");
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
