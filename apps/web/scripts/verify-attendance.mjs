import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(currentDir, "..");
const uiPkg = resolve(webRoot, "../../packages/ui/package.json");
const requireFromUi = createRequire(uiPkg);
const { chromium } = requireFromUi("playwright");
const AxeBuilder = requireFromUi("@axe-core/playwright").default;

const screenshotDir = join(webRoot, "e2e-screenshots");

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
	return {
		userId: "u-sr-1",
		nim: "1202220001",
		name: overrides.name ?? "Alya SR",
		mustChangePassword: false,
		requiresPasswordChange: false,
		departmentCode: "SOSIAL",
		positionCode: "ANGGOTA",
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
		canSubmitAspiration: true,
		canManageAspiration: false,
		canAccessDailyLog: true,
		canWriteDailyLog: true,
		canOverseeDailyLog: false,
		isSuperadmin: false,
		...overrides,
	};
}

function trpcStream(data) {
	return `${JSON.stringify({ 0: [[{ result: { data } }]] })}\n`;
}

function trpcStreamPair(first, second) {
	return `${JSON.stringify({
		0: [[{ result: { data: first } }]],
		1: [[{ result: { data: second } }]],
	})}\n`;
}

function trpcStreamBatch(rawUrl, handlers) {
	const u = new URL(rawUrl);
	const procs = u.pathname
		.replace(/^.*\/trpc\//, "")
		.split(",")
		.filter(Boolean);
	const out = {};
	procs.forEach((proc, idx) => {
		const data = proc in handlers ? handlers[proc] : null;
		out[idx] = [[{ result: { data } }]];
	});
	return `${JSON.stringify(out)}\n`;
}

function trpcError(code, message) {
	return `${JSON.stringify({
		0: [
			[
				{
					error: {
						json: { message, code: -32003, data: { code, httpStatus: 403 } },
					},
				},
			],
		],
	})}\n`;
}

function assert(cond, msg) {
	if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function waitForServer(url, retries = 30) {
	for (let i = 0; i < retries; i += 1) {
		try {
			const res = await fetch(url);
			if (res.status < 500) return;
		} catch {
			// retry
		}
		await new Promise((r) => setTimeout(r, 300));
	}
	throw new Error(`Timed out waiting for ${url}`);
}

async function injectGeo(page, accuracyRef) {
	await page.addInitScript(() => {
		window.__mockGeoAccuracy = 12;
		Object.defineProperty(navigator, "geolocation", {
			configurable: true,
			value: {
				getCurrentPosition(success) {
					success({
						coords: {
							latitude: -6.973,
							longitude: 107.63,
							accuracy: window.__mockGeoAccuracy,
						},
						timestamp: Date.now(),
					});
				},
			},
		});
	});
	if (accuracyRef !== undefined) {
		await page.evaluate((acc) => {
			window.__mockGeoAccuracy = acc;
		}, accuracyRef);
	}
}

async function main() {
	mkdirSync(screenshotDir, { recursive: true });
	const port = 3213;
	const baseUrl = `http://127.0.0.1:${port}`;
	const nextBin = join(webRoot, "node_modules/.bin/next");

	const serverProc = spawn(
		nextBin,
		["start", "--port", String(port), "--hostname", "127.0.0.1"],
		{
			cwd: webRoot,
			env: { ...process.env, NEXT_PUBLIC_SERVER_URL: baseUrl },
			stdio: "ignore",
		},
	);

	const browser = await chromium.launch({
		headless: true,
		executablePath: resolveChromiumExecutable(),
	});

	try {
		await waitForServer(`${baseUrl}/masuk`);

		// ------------------------------------------------------------------
		// 1. SR: 4 scan flows + Target 07 (<=10s, 1-retry GPS recovery) + axe + keyboard + lite
		// ------------------------------------------------------------------
		const srSession = makeSession({ actor: "SR" });
		let checkInMode = "success";

		const ctx = await browser.newContext({
			viewport: { width: 375, height: 812 },
		});
		const page = await ctx.newPage();
		await injectGeo(page);

		await page.route("**/trpc/**", async (route) => {
			const url = route.request().url();
			if (url.includes("identity.session")) {
				return route.fulfill({
					status: 200,
					contentType: "application/json",
					body: trpcStream(srSession),
				});
			}
			if (url.includes("attendance.checkIn")) {
				if (checkInMode === "expired") {
					return route.fulfill({
						status: 200,
						contentType: "application/json",
						body: trpcError("FORBIDDEN", "QR_EXPIRED"),
					});
				}
				return route.fulfill({
					status: 200,
					contentType: "application/json",
					body: trpcStream({
						status:
							checkInMode === "duplicate" ? "ALREADY_CHECKED_IN" : "CHECKED_IN",
						eventName: "Rapat Koordinasi Bulanan",
						attendanceAt: new Date().toISOString(),
						timingClass: "ON_TIME",
					}),
				});
			}
			if (
				url.includes("attendance.ownHistory") &&
				url.includes("attendance.listMyExcuseRequests")
			) {
				const historyPayload = {
					items: [
						{
							attendanceId: "att-1",
							attendanceAt: new Date().toISOString(),
							source: "QR",
							timingClass: "ON_TIME",
							presence: "PRESENT",
							excuse: null,
							event: {
								id: "ev-1",
								title: "Rapat Koordinasi Bulanan SR",
								status: "PUBLISHED",
								startsAt: new Date().toISOString(),
								endsAt: new Date().toISOString(),
							},
						},
					],
					nextOffset: null,
				};
				const body =
					url.indexOf("ownHistory") < url.indexOf("listMyExcuseRequests")
						? trpcStreamPair(historyPayload, [])
						: trpcStreamPair([], historyPayload);
				return route.fulfill({
					status: 200,
					contentType: "application/json",
					body,
				});
			}
			if (url.includes("attendance.listMyExcuseRequests")) {
				return route.fulfill({
					status: 200,
					contentType: "application/json",
					body: trpcStream([]),
				});
			}
			if (url.includes("attendance.list")) {
				return route.fulfill({
					status: 200,
					contentType: "application/json",
					body: trpcStream({
						events: [
							{
								id: "ev-draft-1",
								title: "Musyawarah Tengah Tahun Kepengurusan SR 14",
								description:
									"Persiapan laporan tengah tahun seluruh departemen SR 14.",
								status: "DRAFT",
								startsAt: new Date(Date.now() + 86_400_000 * 14).toISOString(),
								endsAt: new Date(
									Date.now() + 86_400_000 * 14 + 7_200_000,
								).toISOString(),
							},
							{
								id: "ev-live-1",
								title: "Rapat Kerja Triwulan II SR 14",
								description:
									"Sinkronisasi program kerja asrama dan jadwal absensi QR bulanan.",
								status: "PUBLISHED",
								startsAt: new Date(Date.now() + 3_600_000).toISOString(),
								endsAt: new Date(Date.now() + 10_800_000).toISOString(),
							},
							{
								id: "ev-live-2",
								title: "Apel Siaga & Absensi QR Dorm Team",
								description:
									"Pengecekan kesiapan operasional gedung asrama bersama DT.",
								status: "PUBLISHED",
								startsAt: new Date(Date.now() + 86_400_000 * 2).toISOString(),
								endsAt: new Date(
									Date.now() + 86_400_000 * 2 + 5_400_000,
								).toISOString(),
							},
							{
								id: "ev-done-1",
								title: "Briefing Operasional Gedung Dorm Team",
								description:
									"Evaluasi piket malam dan koordinasi lintas gedung.",
								status: "CLOSED",
								startsAt: new Date(Date.now() - 86_400_000).toISOString(),
								endsAt: new Date(Date.now() - 82_800_000).toISOString(),
							},
							{
								id: "ev-done-2",
								title: "Evaluasi Mingguan Pembinaan Gedung SR 14",
								description:
									"Review laporan pembinaan dan kehadiran pekan lalu.",
								status: "CLOSED",
								startsAt: new Date(Date.now() - 86_400_000 * 5).toISOString(),
								endsAt: new Date(
									Date.now() - 86_400_000 * 5 + 5_400_000,
								).toISOString(),
							},
						],
					}),
				});
			}
			if (url.includes("attendance.ownHistory")) {
				return route.fulfill({
					status: 200,
					contentType: "application/json",
					body: trpcStream({
						items: [
							{
								attendanceId: "att-1",
								attendanceAt: new Date().toISOString(),
								source: "QR",
								timingClass: "ON_TIME",
								presence: "PRESENT",
								excuse: null,
								event: {
									id: "ev-1",
									title: "Rapat Koordinasi Bulanan",
									status: "PUBLISHED",
									startsAt: new Date().toISOString(),
									endsAt: new Date().toISOString(),
								},
							},
						],
						nextOffset: null,
					}),
				});
			}
			if (url.includes("attendance.listMyExcuseRequests")) {
				return route.fulfill({
					status: 200,
					contentType: "application/json",
					body: trpcStream([]),
				});
			}
			if (url.includes("attendance.list")) {
				return route.fulfill({
					status: 200,
					contentType: "application/json",
					body: trpcStream({ events: [] }),
				});
			}
			return route.fulfill({
				status: 200,
				contentType: "application/json",
				body: trpcStream(null),
			});
		});

		await page.goto(`${baseUrl}/scan`, { waitUntil: "networkidle" });
		await page.waitForSelector('[data-testid="screen-ABS-01"]');

		// Light mode HP 375 screenshot for EISD comparison + zero horizontal overflow guard
		const scanOverflow = await page.evaluate(
			() => document.documentElement.scrollWidth > window.innerWidth,
		);
		assert(
			!scanOverflow,
			"Mobile /scan must not overflow horizontally at 375px",
		);
		await page.screenshot({
			path: join(screenshotDir, "fase-5-absensi-scan-hp-375.png"),
			fullPage: true,
		});

		// Beranda HP 375 Light screenshot + Menu cepat + Hold-Drag Glass Lens Pill test
		// (Menu cepat & BottomNav berada di Lapis 1; /scan kini layar fokus imersif)
		await page.goto(`${baseUrl}/beranda`, { waitUntil: "networkidle" });
		await page.waitForTimeout(450);
		await page.screenshot({
			path: join(screenshotDir, "eisd-parity-beranda-hp-light.png"),
			fullPage: true,
		});

		// Verify Menu cepat popup opens + Escape closes & restores focus
		const quickMenuBtn = page.getByRole("button", { name: "Menu cepat" });
		await quickMenuBtn.click();
		await page
			.getByRole("menu", { name: "Menu cepat" })
			.waitFor({ state: "visible" });
		await page.waitForTimeout(420);
		await page.screenshot({
			path: join(screenshotDir, "eisd-parity-quickmenu-hp-light.png"),
		});
		// Open "Atur menu" customizer sheet from Menu cepat & verify toggle/reset
		await page.getByRole("menuitem", { name: "Atur menu" }).click();
		await page.waitForSelector('[data-testid="quick-menu-customizer-list"]');
		await page.waitForTimeout(380);
		await page.screenshot({
			path: join(screenshotDir, "eisd-parity-atur-menu-hp.png"),
		});
		await page.keyboard.press("Escape");
		await page
			.locator('[data-testid="quick-menu-customizer-list"]')
			.waitFor({ state: "hidden" });
		console.info(
			"✓ Menu cepat 'Atur menu' customizer sheet works & Esc closes",
		);

		// Re-open Menu cepat and confirm Escape restores focus to trigger
		await quickMenuBtn.click();
		await page
			.getByRole("menu", { name: "Menu cepat" })
			.waitFor({ state: "visible" });
		await page.keyboard.press("Escape");
		await page
			.getByRole("menu", { name: "Menu cepat" })
			.waitFor({ state: "hidden" });
		const focusRestored = await page.evaluate(
			() => document.activeElement?.getAttribute("aria-label") === "Menu cepat",
		);
		assert(focusRestored, "Escape on Menu cepat must restore focus to trigger");
		console.info("✓ Menu cepat glass card opens & Escape restores focus");

		const navTrack = page.locator(
			'nav[aria-label="Navigasi mobile"] .rs-glass-nav',
		);
		const berandaBox = await navTrack
			.getByRole("button", { name: "Beranda" })
			.boundingBox();
		const kegiatanBox = await navTrack
			.getByRole("button", { name: "Kegiatan" })
			.boundingBox();
		assert(
			berandaBox && kegiatanBox,
			"Bottom nav tabs must have bounding boxes",
		);
		await page.mouse.move(
			berandaBox.x + berandaBox.width / 2,
			berandaBox.y + berandaBox.height / 2,
		);
		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.move(
			kegiatanBox.x + kegiatanBox.width / 2,
			kegiatanBox.y + kegiatanBox.height / 2,
			{ steps: 8 },
		);
		const isDragging = await navTrack.getAttribute("data-glass-dragging");
		assert(
			isDragging === "true",
			"Hold + drag on bottom nav must activate glass lens",
		);
		await page.waitForTimeout(160);
		await page.screenshot({
			path: join(screenshotDir, "eisd-parity-liquid-glass-bottomnav.png"),
		});
		await page.mouse.up();
		await page.waitForURL("**/kegiatan", { timeout: 5000 });
		console.info(
			"✓ BottomNav hold + drag glass lens switches to nearest tab (/kegiatan)",
		);

		// Segmented hold + drag liquid-glass pill on /kegiatan (Agenda -> Riwayat)
		const kegSeg = page.locator('[role="tablist"]').first();
		const agendaTabBox = await kegSeg.getByRole("tab").nth(0).boundingBox();
		const riwayatTabBox = await kegSeg.getByRole("tab").nth(1).boundingBox();
		assert(
			agendaTabBox && riwayatTabBox,
			"Kegiatan Segmented tabs must have bounding boxes",
		);
		await page.mouse.move(
			agendaTabBox.x + agendaTabBox.width / 2,
			agendaTabBox.y + agendaTabBox.height / 2,
		);
		await page.mouse.down();
		await page.waitForTimeout(140);
		await page.mouse.move(
			riwayatTabBox.x + riwayatTabBox.width / 2,
			riwayatTabBox.y + riwayatTabBox.height / 2,
			{ steps: 8 },
		);
		const segDragging = await kegSeg.getAttribute("data-glass-dragging");
		assert(
			segDragging === "true",
			"Hold + drag on Segmented must activate glass lens",
		);
		await page.waitForTimeout(160);
		await page.screenshot({
			path: join(screenshotDir, "eisd-parity-liquid-glass-segmented.png"),
		});
		await page.mouse.up();
		console.info(
			"✓ Segmented hold + drag glass lens switches tab on /kegiatan",
		);

		await page.goto(`${baseUrl}/scan`, { waitUntil: "networkidle" });
		await page.waitForSelector('[data-testid="screen-ABS-01"]');

		// Axe audit on /scan
		const scanAxe = await new AxeBuilder({ page }).analyze();
		assert(
			scanAxe.violations.length === 0,
			`Axe violations on /scan: ${JSON.stringify(scanAxe.violations.map((v) => v.id))}`,
		);

		// Keyboard Esc on ABS-13 Panduan izin sheet
		await page.getByRole("button", { name: "Panduan izin" }).click();
		await page.getByRole("dialog").waitFor({ state: "visible" });
		await page.keyboard.press("Escape");
		await page.getByRole("dialog").waitFor({ state: "hidden" });

		// Flow A: Mode Kode manual -> token QR lengkap -> Scan sukses (Target 07: <= 10s)
		await page.getByRole("radio", { name: "Kode manual" }).click();
		await page.getByRole("button", { name: "Punya token QR lengkap?" }).click();
		await page.waitForSelector("#manual-qr-token");
		const t0 = Date.now();
		await page.fill("#manual-qr-token", "valid-session-token-001");
		await page.click('[data-testid="btn-submit-manual-qr"]');
		await page.waitForSelector('[data-testid="scan-result-success"]');
		const elapsedMs = Date.now() - t0;
		assert(
			elapsedMs <= 10_000,
			`Target 07 failed: scan took ${elapsedMs}ms (> 10000ms)`,
		);
		console.info(`✓ Flow 1 (Scan sukses): ${elapsedMs}ms (target ≤10s)`);

		// Reset to manual form for Flow B: Lokasi kurang akurat (>40m) -> Segarkan lokasi -> pulih 1 percobaan
		await page.addInitScript(() => {
			window.__mockGeoAccuracy = 75;
		});
		await page.goto(`${baseUrl}/scan`, { waitUntil: "networkidle" });
		await page.waitForSelector('[data-testid="screen-ABS-01"]');
		await page.getByRole("radio", { name: "Kode manual" }).click();
		await page.getByRole("button", { name: "Punya token QR lengkap?" }).click();
		await page.fill("#manual-qr-token", "valid-session-token-001");
		await page.click('[data-testid="btn-submit-manual-qr"]');
		await page.waitForSelector('[data-testid="scan-result-error"]');
		await page.waitForSelector('[data-testid="btn-refresh-gps"]');
		await page.addInitScript(() => {
			window.__mockGeoAccuracy = 10;
		});
		await page.evaluate(() => {
			window.__mockGeoAccuracy = 10;
		});
		await page.click('[data-testid="btn-refresh-gps"]');
		await page.waitForSelector('[data-testid="scan-result-success"]');
		console.info("✓ Flow 2 (Lokasi kurang akurat -> pulih 1 percobaan) passed");

		// Flow C: Scan gagal (QR_EXPIRED) + Detail teknis sheet + Esc
		checkInMode = "expired";
		await page.goto(`${baseUrl}/scan`, { waitUntil: "networkidle" });
		await page.waitForSelector('[data-testid="screen-ABS-01"]');
		await page.getByRole("radio", { name: "Kode manual" }).click();
		await page.getByRole("button", { name: "Punya token QR lengkap?" }).click();
		await page.fill("#manual-qr-token", "valid-session-token-001");
		await page.click('[data-testid="btn-submit-manual-qr"]');
		await page.waitForSelector('[data-testid="scan-result-error"]');
		const errText = await page
			.locator('[data-testid="scan-result-error"]')
			.innerText();
		assert(!errText.includes("Gagal"), "Error message must not use 'Gagal'");
		await page.getByRole("button", { name: "Detail teknis" }).click();
		await page.getByRole("dialog").waitFor({ state: "visible" });
		await page.keyboard.press("Escape");
		await page.getByRole("dialog").waitFor({ state: "hidden" });
		console.info("✓ Flow 3 (Scan gagal + diagnosis sheet + Esc) passed");

		// Flow D: Scan ganda (ALREADY_CHECKED_IN) via 6-digit CodeInput
		checkInMode = "duplicate";
		await page.goto(`${baseUrl}/scan`, { waitUntil: "networkidle" });
		await page.waitForSelector('[data-testid="screen-ABS-01"]');
		await page.getByRole("radio", { name: "Kode manual" }).click();
		await page.fill("#manual-code", "123456");
		await page.waitForSelector('[data-testid="scan-result-success"]');
		const dupText = await page
			.locator('[data-testid="scan-result-success"]')
			.innerText();
		assert(
			dupText.toLowerCase().includes("sudah tercatat sebelumnya"),
			`Duplicate message mismatch: ${dupText}`,
		);
		console.info("✓ Flow 4 (Scan ganda via kode 6 angka) passed");

		// Mode ringan check on /scan
		await page.evaluate(() => {
			document.documentElement.classList.add("lite");
			document.documentElement.dataset.lite = "true";
		});
		const liteMetrics = await page.evaluate(() => {
			const el = document.querySelector(".backdrop-blur-xl");
			return {
				blur: el ? getComputedStyle(el).backdropFilter : "none",
				dur: el ? getComputedStyle(el).transitionDuration : "0s",
			};
		});
		assert(
			liteMetrics.blur === "none" && liteMetrics.dur === "0s",
			`Mode ringan failed: ${JSON.stringify(liteMetrics)}`,
		);
		console.info("✓ Mode ringan disables blur & transitions on /scan");

		// Riwayat ABS-06 + axe
		await page.goto(`${baseUrl}/kegiatan?segmen=riwayat`, {
			waitUntil: "networkidle",
		});
		await page.waitForSelector('[data-testid="screen-ABS-06"]');
		const riwayatAxe = await new AxeBuilder({ page }).analyze();
		assert(
			riwayatAxe.violations.length === 0,
			`Axe violations on /kegiatan?segmen=riwayat: ${JSON.stringify(riwayatAxe.violations.map((v) => v.id))}`,
		);

		// SR dasar denied on /penilaian/poin
		await page.goto(`${baseUrl}/penilaian/poin`, { waitUntil: "networkidle" });
		await page.waitForSelector('[data-testid="forbidden-view"]');
		console.info("✓ SR dasar: Riwayat axe clean & /penilaian/poin denied");
		await ctx.close();

		// ------------------------------------------------------------------
		// 2. Desktop 1280 screenshot of /scan + HCO /penilaian/poin + DT /izin
		// ------------------------------------------------------------------
		const hcoCtx = await browser.newContext({
			viewport: { width: 1280, height: 800 },
		});
		const hcoPage = await hcoCtx.newPage();
		const hcoSession = makeSession({
			actor: "SR",
			departmentCode: "HCO",
			canManageInternalEvents: true,
			canReadAttendancePoints: true,
			canManageInternalAttendanceManually: true,
		});
		await hcoPage.route("**/trpc/**", async (route) => {
			const url = route.request().url();
			return route.fulfill({
				status: 200,
				contentType: "application/json",
				body: trpcStreamBatch(url, {
					"identity.session": hcoSession,
					"attendance.listMyExcuseRequests": [],
					"attendance.list": {
						events: [
							{
								id: "ev-draft-1",
								title: "Musyawarah Tengah Tahun Kepengurusan SR 14",
								description:
									"Persiapan laporan tengah tahun seluruh departemen SR 14.",
								status: "DRAFT",
								startsAt: new Date(Date.now() + 86_400_000 * 14).toISOString(),
								endsAt: new Date(
									Date.now() + 86_400_000 * 14 + 7_200_000,
								).toISOString(),
							},
							{
								id: "ev-live-1",
								title: "Rapat Kerja Triwulan II SR 14",
								description:
									"Sinkronisasi program kerja asrama dan jadwal absensi QR bulanan.",
								status: "PUBLISHED",
								startsAt: new Date(Date.now() + 3_600_000).toISOString(),
								endsAt: new Date(Date.now() + 10_800_000).toISOString(),
							},
							{
								id: "ev-live-2",
								title: "Apel Siaga & Absensi QR Dorm Team",
								description:
									"Pengecekan kesiapan operasional gedung asrama bersama DT.",
								status: "PUBLISHED",
								startsAt: new Date(Date.now() + 86_400_000 * 2).toISOString(),
								endsAt: new Date(
									Date.now() + 86_400_000 * 2 + 5_400_000,
								).toISOString(),
							},
							{
								id: "ev-done-1",
								title: "Briefing Operasional Gedung Dorm Team",
								description:
									"Evaluasi piket malam dan koordinasi lintas gedung.",
								status: "CLOSED",
								startsAt: new Date(Date.now() - 86_400_000).toISOString(),
								endsAt: new Date(Date.now() - 82_800_000).toISOString(),
							},
							{
								id: "ev-done-2",
								title: "Evaluasi Mingguan Pembinaan Gedung SR 14",
								description:
									"Review laporan pembinaan dan kehadiran pekan lalu.",
								status: "CLOSED",
								startsAt: new Date(Date.now() - 86_400_000 * 5).toISOString(),
								endsAt: new Date(
									Date.now() - 86_400_000 * 5 + 5_400_000,
								).toISOString(),
							},
						],
					},
					"attendance.ownHistory": {
						items: [
							{
								attendanceId: "att-1",
								attendanceAt: new Date().toISOString(),
								source: "QR",
								timingClass: "ON_TIME",
								presence: "PRESENT",
								excuse: null,
								event: {
									id: "ev-1",
									title: "Rapat Koordinasi Bulanan SR",
									status: "PUBLISHED",
									startsAt: new Date().toISOString(),
									endsAt: new Date().toISOString(),
								},
							},
						],
						nextOffset: null,
					},
					"broadcast.list": {
						items: [
							{
								id: "bc-1",
								title: "Batas pengisian penilaian SR periode ini",
								content:
									"Pastikan seluruh formulir penilaian untuk gedung binaan selesai diisi sebelum Jumat pukul 23.59 WIB.",
								linkUrl: null,
								creatorName: "KADEP HCO",
								publishedAt: new Date(Date.now() - 3_600_000).toISOString(),
								expiresAt: new Date(Date.now() + 86_400_000 * 5).toISOString(),
								archivedAt: null,
								status: "ACTIVE",
								canEdit: false,
								canArchive: false,
							},
							{
								id: "bc-2",
								title: "Apel siaga & koordinasi akhir pekan",
								content:
									"Seluruh Senior Resident dan Dorm Team hadir 15 menit sebelum sesi dibuka untuk persiapan QR absensi.",
								linkUrl: null,
								creatorName: "INTI SR",
								publishedAt: new Date(
									Date.now() - 3_600_000 * 11,
								).toISOString(),
								expiresAt: new Date(Date.now() + 86_400_000 * 3).toISOString(),
								archivedAt: null,
								status: "ACTIVE",
								canEdit: false,
								canArchive: false,
							},
						],
						total: 2,
					},
					"attendance.pointsPeriods": [
						{
							periodId: "11111111-1111-4111-8111-111111111111",
							name: "Periode 2026/2027",
							startsOn: "2026-01-01",
							endsOn: "2026-12-31",
						},
					],
					"attendance.pointsRecap": {
						events: [],
						participants: [
							{
								userId: "u-1",
								name: "Alya Putri",
								currentBuildingName: "Gedung 5",
								attendedCount: 3,
								totalPoints: 18,
							},
						],
					},
				}),
			});
		});

		await hcoPage.goto(`${baseUrl}/beranda`, { waitUntil: "networkidle" });
		await hcoPage.waitForTimeout(450);
		const berandaLightAxe = await new AxeBuilder({ page: hcoPage }).analyze();
		assert(
			berandaLightAxe.violations.length === 0,
			`Axe violations on /beranda light: ${JSON.stringify(berandaLightAxe.violations.map((v) => v.id))}`,
		);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-beranda-desktop-light.png"),
			fullPage: true,
		});

		// Verify progressive frosted blur appears behind sticky header when scrolling
		await hcoPage.evaluate(() => window.scrollTo(0, 260));
		await hcoPage.waitForTimeout(300);
		const topbarBlurCheck = await hcoPage.evaluate(() => {
			const header = document.querySelector("header[data-scrolled]");
			const backdrop = document.querySelector(
				'[data-testid="topbar-scroll-blur"]',
			);
			if (!header || !backdrop) return null;
			const cs = getComputedStyle(backdrop);
			const rect = backdrop.getBoundingClientRect();
			return {
				scrolled: header.getAttribute("data-scrolled"),
				opacity: Number(cs.opacity),
				backdropFilter: cs.backdropFilter,
				left: rect.left,
				width: rect.width,
				viewportWidth: window.innerWidth,
			};
		});
		assert(
			topbarBlurCheck &&
				topbarBlurCheck.scrolled === "true" &&
				topbarBlurCheck.opacity > 0.95 &&
				topbarBlurCheck.left === 0 &&
				topbarBlurCheck.width === topbarBlurCheck.viewportWidth &&
				topbarBlurCheck.backdropFilter.includes("blur("),
			`Scrolled TopBar must show full-bleed blurred backdrop: ${JSON.stringify(topbarBlurCheck)}`,
		);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-topbar-scrolled-desktop.png"),
		});
		await hcoPage.evaluate(() => window.scrollTo(0, 0));
		await hcoPage.waitForTimeout(260);
		console.info(
			"✓ Sticky TopBar progressive backdrop blur activates on scroll",
		);

		// Account compact floating sheet (`Akun saya`) from top-right pill + Apa yang baru + drag-down to dismiss
		await hcoPage.click('[data-testid="topbar-account-pill"]');
		await hcoPage.waitForSelector('[data-testid="account-sheet-body"]');
		await hcoPage.waitForTimeout(380);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-account-sheet-desktop.png"),
		});
		// Open "Apa yang baru" sheet from Akun saya & verify axe + close
		await hcoPage.click('[data-testid="btn-whats-new"]');
		await hcoPage.waitForSelector('[data-testid="whats-new-body"]');
		await hcoPage.waitForTimeout(380);
		const whatsNewAxe = await new AxeBuilder({ page: hcoPage }).analyze();
		assert(
			whatsNewAxe.violations.length === 0,
			`Axe violations on Apa yang baru: ${JSON.stringify(whatsNewAxe.violations.map((v) => v.id))}`,
		);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-whats-new-desktop.png"),
		});
		await hcoPage.getByRole("button", { name: "Mengerti" }).click();
		await hcoPage
			.locator('[data-testid="whats-new-body"]')
			.waitFor({ state: "hidden", timeout: 4000 });
		console.info(
			"✓ 'Apa yang baru' sheet opens from Akun saya, axe clean & closes",
		);

		// Verify hold + drag WebGL2 liquid-glass on Terang/Gelap/Sistem inside Akun saya
		const themeSeg = hcoPage.locator(
			'[data-testid="account-sheet-body"] [role="tablist"][aria-label="Pilih tema tampilan"]',
		);
		const terangBox = await themeSeg
			.getByRole("tab", { name: "Terang" })
			.boundingBox();
		const gelapBox = await themeSeg
			.getByRole("tab", { name: "Gelap" })
			.boundingBox();
		assert(
			terangBox && gelapBox,
			"Account sheet theme segmented tabs must have boxes",
		);
		await hcoPage.mouse.move(
			terangBox.x + terangBox.width / 2,
			terangBox.y + terangBox.height / 2,
		);
		await hcoPage.mouse.down();
		await hcoPage.waitForTimeout(140);
		await hcoPage.mouse.move(
			gelapBox.x + gelapBox.width / 2,
			gelapBox.y + gelapBox.height / 2,
			{ steps: 8 },
		);
		const themeDragging = await themeSeg.getAttribute("data-glass-dragging");
		assert(
			themeDragging === "true",
			"Hold + drag on Account sheet theme Segmented must activate glass lens",
		);
		await hcoPage.mouse.up();
		await hcoPage.waitForFunction(
			() =>
				document.documentElement.dataset.theme === "dark" &&
				document.documentElement.dataset.themeTransitioning !== "true",
			{ timeout: 4000 },
		);
		// Switch back to light and wait cleanly for circular theme-reveal View Transition to complete
		await themeSeg.getByRole("tab", { name: "Terang" }).click();
		await hcoPage.waitForFunction(
			() =>
				document.documentElement.dataset.theme === "light" &&
				document.documentElement.dataset.themeTransitioning !== "true",
			{ timeout: 4000 },
		);
		console.info(
			"✓ Akun saya Terang/Gelap/Sistem Segmented hold + drag glass lens works",
		);

		const dragHandleBox = await hcoPage
			.locator('[data-testid="sheet-drag-handle"]')
			.boundingBox();
		assert(dragHandleBox, "Account sheet must have drag handle");
		await hcoPage.mouse.move(
			dragHandleBox.x + dragHandleBox.width / 2,
			dragHandleBox.y + 14,
		);
		await hcoPage.mouse.down();
		await hcoPage.mouse.move(
			dragHandleBox.x + dragHandleBox.width / 2,
			dragHandleBox.y + 160,
			{ steps: 8 },
		);
		await hcoPage.mouse.up();
		await hcoPage
			.locator('[data-testid="account-sheet-body"]')
			.waitFor({ state: "hidden", timeout: 4000 });
		console.info(
			"✓ Desktop Akun saya compact floating sheet opens & drag-down dismisses smoothly",
		);

		// Verify Pengumuman is NOT in Rail navbar and opens as compact floating sheet from TopBar
		const railAnnouncementCount = await hcoPage
			.locator('aside nav button:has-text("Pengumuman")')
			.count();
		assert(
			railAnnouncementCount === 0,
			"Pengumuman must NOT appear in Rail navbar",
		);
		await hcoPage.click('[data-testid="topbar-announcement-btn"]');
		await hcoPage.waitForSelector('[data-testid="announcements-sheet-body"]');
		await hcoPage.waitForTimeout(380);
		const announcementsAxe = await new AxeBuilder({ page: hcoPage }).analyze();
		assert(
			announcementsAxe.violations.length === 0,
			`Axe violations on Pengumuman sheet: ${JSON.stringify(announcementsAxe.violations.map((v) => v.id))}`,
		);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-announcements-sheet-desktop.png"),
		});
		await hcoPage.keyboard.press("Escape");
		await hcoPage
			.locator('[data-testid="announcements-sheet-body"]')
			.waitFor({ state: "hidden", timeout: 4000 });
		console.info(
			"✓ Pengumuman removed from Rail & opens as EISD compact floating sheet (axe clean)",
		);

		// Kegiatan Agenda & Riwayat + Saya desktop screenshots & axe audit
		await hcoPage.goto(`${baseUrl}/kegiatan`, { waitUntil: "networkidle" });
		await hcoPage.waitForSelector('[data-testid="screen-KGT-01"]');
		await hcoPage.waitForTimeout(420);
		const kegiatanAxe = await new AxeBuilder({ page: hcoPage }).analyze();
		assert(
			kegiatanAxe.violations.length === 0,
			`Axe violations on /kegiatan: ${JSON.stringify(kegiatanAxe.violations.map((v) => v.id))}`,
		);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-kegiatan-desktop-light.png"),
			fullPage: true,
		});
		// Verify EISD chevron expand toggle on completed item works cleanly
		await hcoPage
			.getByRole("button", { name: /Lihat rincian Briefing Operasional/i })
			.click();
		await hcoPage
			.locator('[data-testid="agenda-item-ev-done-1"]')
			.getByText("Lihat rekap")
			.waitFor({ state: "visible", timeout: 3000 });
		console.info("✓ Kegiatan EISD Agenda grouping & chevron expand strip work");
		// Desktop Rail category flyout: verify sibling-mounted backdrop-blur over page content + axe
		const railTrack = hcoPage.locator("aside nav [data-glass-dragging]");
		await railTrack.getByRole("button", { name: "Penilaian" }).click();
		await hcoPage.waitForSelector('[data-testid="rail-flyout-menu"]');
		await hcoPage.waitForTimeout(260);
		const flyoutCheck = await hcoPage.evaluate(() => {
			const el = document.querySelector('[data-testid="rail-flyout-menu"]');
			if (!el) return null;
			const cs = getComputedStyle(el);
			return {
				insideAside: Boolean(el.closest("aside")),
				backdropFilter: cs.backdropFilter,
				itemCount: el.querySelectorAll('[role="menuitem"]').length,
			};
		});
		assert(
			flyoutCheck &&
				!flyoutCheck.insideAside &&
				flyoutCheck.backdropFilter.includes("blur(") &&
				flyoutCheck.itemCount >= 2,
			`Rail flyout must mount outside <aside> with real backdrop-blur: ${JSON.stringify(flyoutCheck)}`,
		);
		const flyoutAxe = await new AxeBuilder({ page: hcoPage }).analyze();
		assert(
			flyoutAxe.violations.length === 0,
			`Axe violations on Rail flyout: ${JSON.stringify(flyoutAxe.violations.map((v) => v.id))}`,
		);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-rail-flyout-desktop-light.png"),
		});
		await hcoPage.keyboard.press("Escape");
		await hcoPage
			.locator('[data-testid="rail-flyout-menu"]')
			.waitFor({ state: "hidden", timeout: 3000 });
		console.info(
			"✓ Desktop Rail centered categories & blurred sibling flyout verified (axe clean)",
		);

		// Desktop Rail vertical hold + drag liquid-glass lens test
		const railKegiatanBox = await railTrack
			.getByRole("button", { name: "Kegiatan" })
			.boundingBox();
		const railPenilaianBox = await railTrack
			.getByRole("button", { name: "Penilaian" })
			.boundingBox();
		assert(
			railKegiatanBox && railPenilaianBox,
			"Desktop rail category buttons must have boxes",
		);
		await hcoPage.mouse.move(
			railKegiatanBox.x + railKegiatanBox.width / 2,
			railKegiatanBox.y + railKegiatanBox.height / 2,
		);
		await hcoPage.mouse.down();
		await hcoPage.waitForTimeout(140);
		await hcoPage.mouse.move(
			railPenilaianBox.x + railPenilaianBox.width / 2,
			railPenilaianBox.y + railPenilaianBox.height / 2,
			{ steps: 8 },
		);
		const railDragging = await railTrack.getAttribute("data-glass-dragging");
		assert(
			railDragging === "true",
			"Hold + drag on Desktop Rail must activate glass lens",
		);
		await hcoPage.waitForTimeout(160);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-liquid-glass-rail.png"),
		});
		await hcoPage.mouse.up();
		await hcoPage.waitForURL("**/penilaian", { timeout: 5000 });
		console.info(
			"✓ Desktop Rail vertical hold + drag glass lens switches to /penilaian",
		);
		await hcoPage.goto(`${baseUrl}/kegiatan?segmen=riwayat`, {
			waitUntil: "networkidle",
		});
		await hcoPage.waitForSelector('[data-testid="screen-ABS-06"]');
		await hcoPage.waitForTimeout(420);
		await hcoPage.screenshot({
			path: join(
				screenshotDir,
				"eisd-parity-kegiatan-riwayat-desktop-light.png",
			),
			fullPage: true,
		});
		await hcoPage.goto(`${baseUrl}/saya`, { waitUntil: "networkidle" });
		await hcoPage.waitForTimeout(420);
		const sayaAxe = await new AxeBuilder({ page: hcoPage }).analyze();
		assert(
			sayaAxe.violations.length === 0,
			`Axe violations on /saya: ${JSON.stringify(sayaAxe.violations.map((v) => v.id))}`,
		);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-saya-desktop-light.png"),
			fullPage: true,
		});

		await hcoPage.goto(`${baseUrl}/scan`, { waitUntil: "networkidle" });
		await hcoPage.waitForSelector('[data-testid="screen-ABS-01"]');
		await hcoPage.waitForTimeout(450);
		await hcoPage.screenshot({
			path: join(screenshotDir, "fase-5-absensi-scan-desktop-1280.png"),
			fullPage: true,
		});

		// Dark mode desktop parity + axe check on /scan and /beranda
		await hcoPage.evaluate(() => {
			document.documentElement.classList.add("dark");
			document.documentElement.dataset.theme = "dark";
		});
		await hcoPage.waitForTimeout(800);
		const scanDarkAxe = await new AxeBuilder({ page: hcoPage }).analyze();
		assert(
			scanDarkAxe.violations.length === 0,
			`Axe violations on /scan dark: ${JSON.stringify(scanDarkAxe.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => ({ t: n.target, s: n.any?.[0]?.message })) })))}`,
		);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-scan-desktop-dark.png"),
			fullPage: true,
		});
		await hcoPage.goto(`${baseUrl}/beranda`, { waitUntil: "networkidle" });
		await hcoPage.evaluate(() => {
			document.documentElement.classList.add("dark");
			document.documentElement.dataset.theme = "dark";
		});
		await hcoPage.waitForTimeout(450);
		await hcoPage.screenshot({
			path: join(screenshotDir, "eisd-parity-beranda-desktop-dark.png"),
			fullPage: true,
		});
		const berandaDarkAxe = await new AxeBuilder({ page: hcoPage }).analyze();
		assert(
			berandaDarkAxe.violations.length === 0,
			`Axe violations on /beranda dark: ${JSON.stringify(berandaDarkAxe.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => ({ t: n.target, s: n.any?.[0]?.message })) })))}`,
		);
		await hcoPage.evaluate(() => {
			document.documentElement.classList.remove("dark");
			document.documentElement.dataset.theme = "light";
		});

		await hcoPage.goto(`${baseUrl}/penilaian/poin`, {
			waitUntil: "networkidle",
		});
		await hcoPage.waitForSelector('[data-testid="screen-ABS-12"]');
		const poinAxe = await new AxeBuilder({ page: hcoPage }).analyze();
		assert(
			poinAxe.violations.length === 0,
			`Axe violations on /penilaian/poin: ${JSON.stringify(poinAxe.violations.map((v) => v.id))}`,
		);
		await hcoCtx.close();
		console.info(
			"✓ HCO desktop 1280 /scan screenshot + /penilaian/poin axe clean",
		);

		// 3. DT on /kegiatan/ev-1/izin (honest unavailable state)
		const dtCtx = await browser.newContext({
			viewport: { width: 375, height: 812 },
		});
		const dtPage = await dtCtx.newPage();
		await dtPage.route("**/trpc/identity.session*", (route) =>
			route.fulfill({
				status: 200,
				contentType: "application/json",
				body: trpcStream(
					makeSession({
						actor: "DT",
						name: "Gilang DT",
						departmentCode: null,
						positionCode: null,
						canAccessDailyLog: false,
						canWriteDailyLog: false,
					}),
				),
			}),
		);
		await dtPage.goto(`${baseUrl}/kegiatan/ev-1/izin`, {
			waitUntil: "networkidle",
		});
		await dtPage.waitForSelector('[data-testid="screen-ABS-05"]');
		const dtIzinText = await dtPage.locator("main").innerText();
		assert(
			dtIzinText.includes("belum tersedia"),
			"DT /izin must show honest unavailable notice",
		);
		await dtCtx.close();
		console.info("✓ DT /kegiatan/ev-1/izin honest unavailable notice passed");

		// 4. Login `/masuk` Light & Dark desktop + HP screenshots + button-origin theme reveal check
		const loginCtx = await browser.newContext({
			viewport: { width: 1280, height: 800 },
		});
		const loginPage = await loginCtx.newPage();
		await loginPage.route("**/trpc/**", (route) =>
			route.fulfill({
				status: 200,
				contentType: "application/json",
				body: trpcStream(null),
			}),
		);
		await loginPage.goto(`${baseUrl}/masuk`, { waitUntil: "networkidle" });
		await loginPage.waitForTimeout(420);
		const loginLightAxe = await new AxeBuilder({ page: loginPage }).analyze();
		assert(
			loginLightAxe.violations.length === 0,
			`Axe violations on /masuk light: ${JSON.stringify(loginLightAxe.violations.map((v) => v.id))}`,
		);
		await loginPage.screenshot({
			path: join(screenshotDir, "eisd-parity-login-desktop-light.png"),
		});
		const darkBtn = loginPage.locator('[data-testid="login-theme-dark"]');
		const darkBtnBox = await darkBtn.boundingBox();
		assert(darkBtnBox, "Login dark theme button must exist");
		await darkBtn.click();
		await loginPage.waitForTimeout(700);
		const revealCoords = await loginPage.evaluate(() => ({
			x: Number.parseFloat(
				document.documentElement.style.getPropertyValue("--rs-theme-x") || "0",
			),
			y: Number.parseFloat(
				document.documentElement.style.getPropertyValue("--rs-theme-y") || "0",
			),
			theme: document.documentElement.dataset.theme,
		}));
		assert(
			revealCoords.theme === "dark" &&
				Math.abs(revealCoords.x - (darkBtnBox.x + darkBtnBox.width / 2)) < 4 &&
				Math.abs(revealCoords.y - (darkBtnBox.y + darkBtnBox.height / 2)) < 4,
			`Theme reveal origin must match clicked button center, got ${JSON.stringify(revealCoords)} vs ${JSON.stringify(darkBtnBox)}`,
		);
		const loginDarkAxe = await new AxeBuilder({ page: loginPage }).analyze();
		assert(
			loginDarkAxe.violations.length === 0,
			`Axe violations on /masuk dark: ${JSON.stringify(loginDarkAxe.violations.map((v) => v.id))}`,
		);
		await loginPage.screenshot({
			path: join(screenshotDir, "eisd-parity-login-desktop-dark.png"),
		});
		await loginCtx.close();
		console.info(
			"✓ Login Light & Dark axe clean + theme reveal radiates from clicked button center",
		);

		console.info("ALL FASE 5 ATTENDANCE PLAYWRIGHT TESTS PASSED.");
	} finally {
		await browser.close();
		serverProc.kill("SIGTERM");
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
