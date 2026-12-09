import { expect, test } from "bun:test";

import { getApiRewrites } from "./api-rewrites";

test("same-origin proxy exposes only auth, tRPC, the public read APIs and the explicit backup endpoint", () => {
	expect(getApiRewrites("https://api.example.test/")).toEqual([
		{
			source: "/api/auth/:path*",
			destination: "https://api.example.test/api/auth/:path*",
		},
		{
			source: "/trpc/:path*",
			destination: "https://api.example.test/trpc/:path*",
		},
		{
			source: "/api/v1/public/cms/:path*",
			destination: "https://api.example.test/api/v1/public/cms/:path*",
		},
		{
			source: "/api/public/cms/:path*",
			destination: "https://api.example.test/api/public/cms/:path*",
		},
		{
			source: "/api/public/aspirasi/:path*",
			destination: "https://api.example.test/api/public/aspirasi/:path*",
		},
		{
			source: "/api/admin/database-backup",
			destination: "https://api.example.test/api/admin/database-backup",
		},
	]);
	expect(getApiRewrites(undefined)).toEqual([]);
});

test("upstream must not embed credentials, paths, query strings or non-HTTP schemes", () => {
	for (const upstream of [
		"https://user:synthetic@api.example.test",
		"https://api.example.test/path",
		"https://api.example.test?key=synthetic",
		"https://api.example.test#fragment",
		"ftp://api.example.test",
	]) {
		expect(() => getApiRewrites(upstream)).toThrow(
			"HTTP(S) origin without credentials or a path",
		);
	}
});
