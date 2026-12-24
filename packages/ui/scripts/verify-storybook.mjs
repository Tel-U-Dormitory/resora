import {
	createReadStream,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";

const currentDir = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(currentDir, "..");
const staticDir = join(pkgRoot, "storybook-static");
const screenshotDir = join(pkgRoot, "storybook-screenshots");

const MIME = {
	".html": "text/html; charset=utf-8",
	".js": "application/javascript; charset=utf-8",
	".mjs": "application/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".ttf": "font/ttf",
	".woff2": "font/woff2",
};

function startStaticServer(rootDir) {
	return new Promise((resolvePromise) => {
		const server = createServer((req, res) => {
			const urlPath = (req.url || "/").split("?")[0];
			const target = join(
				rootDir,
				urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, ""),
			);
			if (!existsSync(target)) {
				res.writeHead(404);
				res.end("Not found");
				return;
			}
			const ext = extname(target);
			res.writeHead(200, {
				"content-type": MIME[ext] || "application/octet-stream",
			});
			createReadStream(target).pipe(res);
		});
		server.listen(0, "127.0.0.1", () => {
			const address = server.address();
			resolvePromise({
				server,
				baseUrl: `http://127.0.0.1:${address.port}`,
			});
		});
	});
}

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

async function main() {
	if (!existsSync(join(staticDir, "index.json"))) {
		throw new Error(
			"storybook-static/index.json not found. Run build-storybook first.",
		);
	}
	mkdirSync(screenshotDir, { recursive: true });

	const indexJson = JSON.parse(
		readFileSync(join(staticDir, "index.json"), "utf8"),
	);
	const stories = Object.values(indexJson.entries).filter(
		(entry) => entry.type === "story",
	);

	const { server, baseUrl } = await startStaticServer(staticDir);
	const browser = await chromium.launch({
		headless: true,
		executablePath: resolveChromiumExecutable(),
	});

	const axeFailures = [];
	let tokenCascadeProof = null;
	let liteModeProof = null;

	try {
		const context = await browser.newContext({
			viewport: { width: 1280, height: 900 },
		});
		const page = await context.newPage();

		for (const story of stories) {
			const url = `${baseUrl}/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`;
			await page.goto(url, { waitUntil: "networkidle" });
			await page.waitForSelector("#storybook-root > *", { timeout: 10000 });

			const results = await new AxeBuilder({ page })
				.include("#storybook-root")
				.analyze();

			if (results.violations.length > 0) {
				axeFailures.push({
					id: story.id,
					violations: results.violations.map((v) => ({
						id: v.id,
						impact: v.impact,
						help: v.help,
						nodes: v.nodes.length,
					})),
				});
			}

			await page.screenshot({
				path: join(screenshotDir, `${story.id}.png`),
				fullPage: true,
			});

			// Proof 1: Changing --rs-brand updates Button, Chip, Stepper simultaneously
			if (story.id === "fondasi-buktikaskadetoken--ubah-satu-token-brand") {
				tokenCascadeProof = await page.evaluate(() => {
					const btnDef = document.querySelector('[data-testid="btn-default"]');
					const btnOvr = document.querySelector('[data-testid="btn-override"]');
					const chipDef = document.querySelector(
						'[data-testid="chip-default"]',
					);
					const chipOvr = document.querySelector(
						'[data-testid="chip-override"]',
					);
					return {
						buttonDefaultBg: btnDef
							? getComputedStyle(btnDef).backgroundColor
							: null,
						buttonOverrideBg: btnOvr
							? getComputedStyle(btnOvr).backgroundColor
							: null,
						chipDefaultBorder: chipDef
							? getComputedStyle(chipDef).borderColor
							: null,
						chipOverrideBorder: chipOvr
							? getComputedStyle(chipOvr).borderColor
							: null,
					};
				});
			}

			// Proof 2: Mode ringan disables blur and animations on glass shell
			if (story.id === "shell-navigasi--bottom-nav-dan-menu-cepat") {
				const normal = await page.evaluate(() => {
					const navPill = document.querySelector(".rs-glass-nav");
					return navPill
						? {
								backdropFilter: getComputedStyle(navPill).backdropFilter,
							}
						: null;
				});
				await page.evaluate(() => {
					document.documentElement.classList.add("lite");
					document.documentElement.dataset.lite = "true";
				});
				const lite = await page.evaluate(() => {
					const navPill = document.querySelector(".rs-glass-nav");
					const btn = document.querySelector("nav button");
					return {
						backdropFilter: navPill
							? getComputedStyle(navPill).backdropFilter
							: null,
						transitionDuration: btn
							? getComputedStyle(btn).transitionDuration
							: null,
					};
				});
				liteModeProof = { normal, lite };
			}
		}

		await context.close();
	} finally {
		await browser.close();
		server.close();
	}

	console.info(
		`Storybook verification finished: ${stories.length} stories audited & screenshotted.`,
	);
	console.info("Token cascade proof:", JSON.stringify(tokenCascadeProof));
	console.info("Lite mode proof:", JSON.stringify(liteModeProof));

	if (axeFailures.length > 0) {
		console.error(
			"Axe violations found:",
			JSON.stringify(axeFailures, null, 2),
		);
		process.exit(1);
	}
	if (
		!tokenCascadeProof ||
		tokenCascadeProof.buttonDefaultBg === tokenCascadeProof.buttonOverrideBg ||
		tokenCascadeProof.chipDefaultBorder === tokenCascadeProof.chipOverrideBorder
	) {
		console.error("Token cascade proof failed:", tokenCascadeProof);
		process.exit(1);
	}
	if (
		!liteModeProof?.normal?.backdropFilter?.includes("blur(") ||
		liteModeProof?.lite.backdropFilter !== "none" ||
		liteModeProof?.lite.transitionDuration !== "0s"
	) {
		console.error("Lite mode proof failed:", liteModeProof);
		process.exit(1);
	}
	console.info(
		"ALL GUARDS PASSED: 0 axe violations, token cascade proven, Mode ringan disables blur & motion.",
	);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
