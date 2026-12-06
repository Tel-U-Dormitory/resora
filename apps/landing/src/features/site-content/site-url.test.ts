import { expect, test } from "bun:test";
import { publicSiteUrl } from "./site-url";

test("site origin is runtime-configurable and production cannot inherit a development fallback", () => {
  expect(publicSiteUrl("https://first.example.com", "production").origin).toBe("https://first.example.com");
  expect(publicSiteUrl("https://second.example.com", "production").origin).toBe("https://second.example.com");
  expect(() => publicSiteUrl(undefined, "production")).toThrow("required at runtime");
  expect(publicSiteUrl(undefined, "development").origin).toBe("http://127.0.0.1:3002");
  expect(publicSiteUrl("http://127.0.0.1:3202", "production").origin).toBe("http://127.0.0.1:3202");
});

test("public metadata URLs reject credentials, paths, queries and unsafe production protocols", () => {
  for (const value of ["not a URL", "http://public.example.com", "ftp://example.com", "https://user:private@example.com", "https://example.com/path", "https://example.com?q=x", "https://example.com/#fragment"]) {
    expect(() => publicSiteUrl(value, "production")).toThrow();
  }
});
