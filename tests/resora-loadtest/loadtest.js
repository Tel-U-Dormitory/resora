// RESORA controlled authentication load test (Grafana k6).
// Use ONLY against an isolated, approved HTTPS VPS/Preview environment.
// One synthetic account per VU: Web login, the static Beranda page, then its first data batch.

import { check } from "k6";
import { SharedArray } from "k6/data";
import { vu } from "k6/execution";
import http from "k6/http";
import { Counter, Trend } from "k6/metrics";

const users = new SharedArray("approved synthetic accounts", () => {
	let raw;
	try {
		raw = JSON.parse(open(__ENV.ACCOUNTS_FILE || "./accounts.local.json"));
	} catch (_) {
		throw new Error("Unable to read the private synthetic accounts fixture");
	}
	if (!Array.isArray(raw.accounts))
		throw new Error("Expected an accounts array in the private fixture");
	return raw.accounts;
});

const vus = Number(__ENV.VUS || "2");
const offset = Number(__ENV.ACCOUNT_OFFSET || "0");
const loginOk = new Counter("resora_login_200");
const loginLimited = new Counter("resora_login_429");
const login5xx = new Counter("resora_login_5xx");
const loginOther = new Counter("resora_login_other");
const journeyOk = new Counter("resora_journey_success");
const journeyFailed = new Counter("resora_journey_failed");
const http429 = new Counter("resora_http_429");
const http4xx = new Counter("resora_http_4xx"); // Excludes 429 (reported separately).
const http5xx = new Counter("resora_http_5xx");
const networkFailures = new Counter("resora_network_failures");
const loginMs = new Trend("resora_login_ms", true);
const pageMs = new Trend("resora_page_ms", true);
const dataMs = new Trend("resora_data_ms", true);
const journeyMs = new Trend("resora_journey_ms", true);

// What Beranda requests first. The first entry proves whose session answered.
const homeQueries = {
	"identity.session": undefined,
	"attendance.list": {},
	"attendance.ownHistory": { limit: 10, offset: 0 },
	"attendance.ownDashboardSummary": undefined,
	"dashboard.highlights": undefined,
};
const homeDataPath = `/trpc/${Object.keys(homeQueries).join(",")}?batch=1&input=${encodeURIComponent(
	JSON.stringify(Object.assign({}, Object.values(homeQueries))),
)}`;

export const options = {
	summaryTrendStats: ["min", "p(50)", "p(95)", "max"],
	scenarios: {
		auth_journey: {
			executor: "per-vu-iterations",
			vus,
			iterations: 1,
			maxDuration: "90s",
			gracefulStop: "0s",
		},
	},
	// A simultaneous wave may already be in flight. Never escalate VUs after a failed run.
	thresholds: {
		checks: ["rate==1"],
		resora_journey_success: [`count==${vus}`],
		resora_journey_failed: ["count==0"],
		resora_journey_ms: ["p(95)<=10000"],
		resora_http_429: ["count==0"],
		resora_http_4xx: ["count==0"],
		resora_http_5xx: [
			{ threshold: "count==0", abortOnFail: true, delayAbortEval: "5s" },
		],
		resora_network_failures: ["count==0"],
	},
};

export function setup() {
	if (__ENV.APPROVE_ISOLATED_TARGET !== "yes") {
		throw new Error(
			"STOP: set APPROVE_ISOLATED_TARGET=yes only after verifying test DB isolation",
		);
	}
	const target = __ENV.TARGET_ORIGIN || "";
	const web = __ENV.WEB_ORIGIN || "";
	const originPattern =
		/^https?:\/\/(?:[a-zA-Z0-9.-]+|\[[a-fA-F0-9:]+\])(?::\d+)?$/;
	if (!originPattern.test(target) || !originPattern.test(web)) {
		throw new Error(
			"TARGET_ORIGIN and WEB_ORIGIN must be HTTP(S) origins without paths or trailing slashes",
		);
	}
	if (target !== web || !target.startsWith("https://"))
		throw new Error(
			"STOP: this journey must use the same verified isolated HTTPS Web origin for every request",
		);
	const hostname = target
		.slice("https://".length)
		.replace(/:\d+$/, "")
		.replace(/\.$/, "")
		.toLowerCase();
	if (
		[
			"resora.telkomdormitory.com",
			"www.resora.telkomdormitory.com",
			"telkomdormitory.com",
			"www.telkomdormitory.com",
			"resora-telu.vercel.app",
			"resora-api.vercel.app",
		].includes(hostname)
	)
		throw new Error(
			"STOP: Production origins are forbidden for authentication load tests",
		);
	if (!Number.isInteger(vus) || vus < 1 || vus > 50)
		throw new Error("VUS must be 1..50");
	if (!Number.isInteger(offset) || offset < 0)
		throw new Error("ACCOUNT_OFFSET must be >= 0");
	if (users.length < offset + vus)
		throw new Error(
			"Not enough distinct synthetic accounts for requested VUS/offset",
		);
	const selected = new Set();
	for (let i = offset; i < offset + vus; i++) {
		const account = users[i];
		const suffix =
			typeof account?.username === "string"
				? Number(account.username.slice(-3))
				: Number.NaN;
		if (
			typeof account?.username !== "string" ||
			!/^lt_resora_20261014_\d{3}$/.test(account.username) ||
			suffix < 1 ||
			suffix > 50 ||
			typeof account.password !== "string" ||
			!account.password ||
			account.password.startsWith("REPLACE_") ||
			selected.has(account.username)
		)
			throw new Error(
				`Invalid, duplicate or unapproved synthetic account at index ${i}`,
			);
		selected.add(account.username);
	}
	return { target, web };
}

function reportFailure(phase, status) {
	const httpStatus = Number.isInteger(status) ? status : 0;
	const classification =
		httpStatus === 429
			? "RATE_LIMITED"
			: httpStatus === 401
				? "UNAUTHORIZED"
				: httpStatus === 403
					? "FORBIDDEN"
					: httpStatus >= 300 && httpStatus < 400
						? "REDIRECT"
						: httpStatus >= 500
							? "SERVER_ERROR"
							: httpStatus === 0
								? "NETWORK_ERROR"
								: httpStatus < 300
									? "UNEXPECTED_CONTENT"
									: "OTHER";
	console.warn(
		`RESORA_REQUEST_FAILURE phase=${phase} status=${httpStatus} classification=${classification}`,
	);
}

function countHttpFailure(status) {
	if (status === 0) networkFailures.add(1);
	else if (status === 429) http429.add(1);
	else if (status >= 400 && status < 500) http4xx.add(1);
	else if (status >= 500) http5xx.add(1);
}

/** The page is the same static shell for everyone; the login page has a password field. */
function isHomePage(response) {
	const body = String(response.body || "");
	return (
		response.status === 200 &&
		String(response.headers["Content-Type"] || "").includes("text/html") &&
		body.includes('id="aplikasi"') &&
		!body.includes('type="password"')
	);
}

/** Every query succeeded and the session belongs to this VU. Never print the body. */
function isOwnHomeData(response, username) {
	if (response.status !== 200) return false;
	try {
		const results = JSON.parse(response.body);
		return (
			results.length === Object.keys(homeQueries).length &&
			results.every((entry) => entry.result) &&
			results[0].result.data.nim === username
		);
	} catch (_) {
		return false;
	}
}

export default function (cfg) {
	const account = users[offset + vu.idInTest - 1];
	// Do not forward an inherited Preview protection secret to a VPS.
	const webBypassSecret = /\.vercel\.app\.?(?::\d+)?$/i.test(cfg.web)
		? __ENV.VERCEL_WEB_BYPASS_SECRET || __ENV.VERCEL_BYPASS_SECRET
		: undefined;
	const headers = { "Content-Type": "application/json", Origin: cfg.web };
	if (webBypassSecret) headers["x-vercel-protection-bypass"] = webBypassSecret;
	const params = (name) => ({
		headers,
		redirects: 0,
		timeout: "15s",
		tags: { name },
	});
	// Explicit zero samples make failure counts/thresholds available on successful runs.
	for (const metric of [
		loginOk,
		loginLimited,
		login5xx,
		loginOther,
		journeyOk,
		journeyFailed,
		http429,
		http4xx,
		http5xx,
		networkFailures,
	])
		metric.add(0);
	const started = Date.now();
	const fail = (phase, status) => {
		countHttpFailure(status);
		reportFailure(phase, status);
		journeyFailed.add(1);
		journeyMs.add(Date.now() - started);
	};

	const login = http.post(
		`${cfg.web}/api/auth/sign-in/username`,
		JSON.stringify({ username: account.username, password: account.password }),
		params("RESORA_LOGIN"),
	);
	loginMs.add(login.timings.duration);
	if (login.status === 200) loginOk.add(1);
	else if (login.status === 429) loginLimited.add(1);
	else if (login.status >= 500) login5xx.add(1);
	else loginOther.add(1);
	if (!check(login, { "login HTTP 200": (r) => r.status === 200 }))
		return fail("LOGIN", login.status);

	// k6 keeps a separate cookie jar for each VU; both reads use its login cookie.
	const page = http.get(`${cfg.web}/beranda`, params("RESORA_PAGE"));
	pageMs.add(page.timings.duration);
	if (!check(page, { "Beranda page": isHomePage }))
		return fail("PAGE", page.status);

	const data = http.get(`${cfg.web}${homeDataPath}`, params("RESORA_DATA"));
	dataMs.add(data.timings.duration);
	const own = { "own Beranda data": (r) => isOwnHomeData(r, account.username) };
	if (!check(data, own)) return fail("DATA", data.status);

	journeyOk.add(1);
	journeyMs.add(Date.now() - started);
}
