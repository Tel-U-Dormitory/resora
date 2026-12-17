import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SCAN_ROOTS = ["apps/web/src", "packages/ui/src"];
const ALLOWED_RAW_FILES = new Set(["packages/ui/src/styles/tokens.css"]);
const EXTENSIONS = new Set([".ts", ".tsx", ".css"]);

export interface TokenViolation {
	file: string;
	line: number;
	rule: string;
	snippet: string;
}

const RULES: ReadonlyArray<{ name: string; pattern: RegExp }> = [
	{
		name: "no-raw-hex-color",
		pattern:
			/#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g,
	},
	{
		name: "no-raw-color-function",
		pattern: /\b(?:rgb|rgba|hsl|hsla|oklch)\s*\(/gi,
	},
	{
		name: "no-raw-tailwind-duration",
		pattern: /\bduration-\[\d+(?:ms|s)\]/g,
	},
	{
		name: "no-raw-tailwind-radius",
		pattern: /\brounded(?:-[a-z]+)?-\[\d+(?:px|rem)\]/g,
	},
];

export function scanSourceForRawTokens(
	file: string,
	content: string,
): TokenViolation[] {
	if (ALLOWED_RAW_FILES.has(file)) return [];
	const violations: TokenViolation[] = [];
	const lines = content.split("\n");
	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i] ?? "";
		const trimmed = line.trim();
		if (
			trimmed.startsWith("//") ||
			trimmed.startsWith("/*") ||
			trimmed.startsWith("*")
		) {
			continue;
		}
		for (const rule of RULES) {
			rule.pattern.lastIndex = 0;
			const match = rule.pattern.exec(line);
			if (match) {
				violations.push({
					file,
					line: i + 1,
					rule: rule.name,
					snippet: match[0],
				});
			}
		}
	}
	return violations;
}

function walkFiles(dir: string): string[] {
	if (!existsSync(dir)) return [];
	const results: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		const stat = statSync(full);
		if (stat.isDirectory()) {
			if (
				entry === "node_modules" ||
				entry === "storybook-static" ||
				entry === "storybook-screenshots"
			) {
				continue;
			}
			results.push(...walkFiles(full));
		} else if (
			EXTENSIONS.has(extname(entry)) &&
			!entry.endsWith(".test.ts") &&
			!entry.endsWith(".test.tsx")
		) {
			results.push(full);
		}
	}
	return results;
}

if (import.meta.main) {
	const root = fileURLToPath(new URL("../", import.meta.url));
	const allViolations: TokenViolation[] = [];
	for (const scanRoot of SCAN_ROOTS) {
		const files = walkFiles(join(root, scanRoot));
		for (const absPath of files) {
			const relPath = relative(root, absPath).replaceAll("\\", "/");
			const content = readFileSync(absPath, "utf8");
			allViolations.push(...scanSourceForRawTokens(relPath, content));
		}
	}

	if (allViolations.length > 0) {
		console.error(
			`Design token lint failed (${allViolations.length} violation(s)):`,
		);
		for (const v of allViolations) {
			console.error(`  ${v.file}:${v.line} [${v.rule}] ${v.snippet}`);
		}
		process.exit(1);
	}
	console.info(
		"Design token lint passed (0 raw colors, durations, or radii outside tokens.css).",
	);
}
