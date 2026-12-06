import { afterAll, afterEach, expect, spyOn, test } from "bun:test";
import { createCmsRepositories } from "./cms-client";
import { lastPage, pageHref, readPage } from "./pagination";
import { safeLoad } from "@/features/site-content/safe-load";

const cover = { url: "https://media.example.com/cms/synthetic", alt: "Gambar sintetis", width: 128, height: 96 };
const article = { slug: "simulasi-artikel", section: "ARTIKEL", category: "BERITA", title: "SIMULASI artikel", summary: null, coverImage: cover, publishedAt: "2026-12-06T00:00:00Z", updatedAt: "2026-12-06T00:00:00Z" };
const envelope = (items: unknown[], page = 1, pageSize = 12, total = items.length) => ({ items, page, pageSize, total });
const client = (payload: unknown, status = 200) => createCmsRepositories(() => "https://cms.example.com/api/public/cms", async () => Response.json(payload, { status }));
const log = spyOn(console, "error").mockImplementation(() => {});
afterEach(() => log.mockClear());
afterAll(() => log.mockRestore());

test("list maps only public summary fields and sends the combined category query without cache or credentials", async () => {
  const api = createCmsRepositories(() => "http://cms:3000/api/public/cms/", async (url, options) => {
    const target = new URL(url);
    expect(target.pathname).toBe("/api/public/cms/contents");
    expect(target.searchParams.get("categories")).toBe("BERITA,DOKUMENTASI");
    expect(target.searchParams.get("pageSize")).toBe("4");
    expect(options.cache).toBe("no-store");
    expect(options.credentials).toBe("omit");
    expect(options.redirect).toBe("error");
    expect(options.signal).toBeInstanceOf(AbortSignal);
    expect(options.headers).toEqual({ Accept: "application/json" });
    return Response.json(envelope([{ ...article, body: "not a list field", editorId: "private" }], 1, 4));
  });
  const result = await api.news.list({ pageSize: 4 });
  expect(result.items[0]).toEqual({ slug: article.slug, title: article.title, summary: undefined, thumbnail: cover, publishedAt: article.publishedAt });
  expect(result.items[0]).not.toHaveProperty("body");
  expect(result.items[0]).not.toHaveProperty("editorId");
});

test("detail retains cover in gallery, dimensions, plain text, and strips unrelated fields", async () => {
  const result = await client({ ...article, body: "Isi\n\n<script>teks saja</script>", images: [cover, { ...cover, url: "https://media.example.com/cms/second" }], nim: "private" }).news.find(article.slug);
  expect(result?.gallery?.[0]).toEqual(cover);
  expect(result?.gallery).toHaveLength(2);
  expect(result?.body).toContain("<script>teks saja</script>");
  expect(result).not.toHaveProperty("nim");
});

test("pagination forwards query and preserves total rather than merging separate categories", async () => {
  const api = createCmsRepositories(() => "https://cms.example.com/api/public/cms", async (url) => {
    expect(new URL(url).searchParams.get("page")).toBe("2");
    return Response.json(envelope([article], 2, 3, 4));
  });
  expect(await api.news.list({ page: 2, pageSize: 3 })).toMatchObject({ page: 2, pageSize: 3, total: 4 });
  await expect(client(envelope([], 2)).news.list()).rejects.toMatchObject({ code: "CMS_INVALID_RESPONSE" });
});

test("announcements require server-provided summary and use the announcement filter", async () => {
  const api = createCmsRepositories(() => "https://cms.example.com/api/public/cms", async (url) => {
    const query = new URL(url).searchParams;
    expect(query.get("category")).toBe("PENGUMUMAN");
    expect(query.get("section")).toBe("ARTIKEL");
    return Response.json(envelope([{ ...article, category: "PENGUMUMAN", summary: "Ringkasan dari backend" }]));
  });
  expect((await api.announcements.list()).items[0]?.summary).toBe("Ringkasan dari backend");
  await expect(client(envelope([{ ...article, category: "PENGUMUMAN" }])).announcements.list()).rejects.toMatchObject({ code: "CMS_INVALID_RESPONSE" });
});

test("achievements consume PRESTASI summaries without inventing a detail endpoint", async () => {
  const api = createCmsRepositories(() => "https://cms.example.com/api/public/cms", async (url) => {
    expect(new URL(url).searchParams.get("section")).toBe("PRESTASI");
    return Response.json(envelope([{ ...article, section: "PRESTASI", category: null }]));
  });
  expect((await api.achievements.list()).items[0]?.thumbnail).toEqual(cover);
  expect(api.achievements).not.toHaveProperty("find");
});

test("news detail rejects announcements and achievements even when published", async () => {
  for (const item of [{ ...article, category: "PENGUMUMAN" }, { ...article, section: "PRESTASI", category: null }]) {
    expect(await client(item).news.find(article.slug)).toBeUndefined();
  }
  await expect(client({ ...article, slug: "wrong-slug" }).news.find(article.slug)).rejects.toMatchObject({ code: "CMS_INVALID_RESPONSE" });
});

test("only detail 404 becomes not found; upstream HTTP failures remain errors", async () => {
  expect(await client({ code: "NOT_FOUND" }, 404).news.find(article.slug)).toBeUndefined();
  for (const status of [404, 500, 503]) {
    await expect(client({ code: "INTERNAL_ERROR" }, status).news.list()).rejects.toMatchObject({ code: "CMS_HTTP_ERROR", status });
  }
  await expect(client({}, 503).news.find(article.slug)).rejects.toMatchObject({ code: "CMS_HTTP_ERROR", status: 503 });
});

test("invalid payload, category, image URLs, dimensions and malformed JSON fail safely", async () => {
  for (const payload of [
    { data: [] }, envelope([{ ...article, title: 123 }]),
    envelope([{ ...article, category: "PENGUMUMAN" }]),
    envelope([{ ...article, coverImage: { ...cover, width: -1 } }]),
    envelope([{ ...article, coverImage: { ...cover, url: "http://private.example.com/image" } }]),
    envelope([{ ...article, coverImage: { ...cover, url: "https://media.example.com/image?X-Amz-Signature=private" } }]),
  ]) await expect(client(payload).news.list()).rejects.toMatchObject({ code: "CMS_INVALID_RESPONSE" });
  const api = createCmsRepositories(() => "https://cms.example.com", async () => new Response("not json"));
  await expect(api.news.list()).rejects.toMatchObject({ code: "CMS_INVALID_RESPONSE" });
});

test("network failures and timeouts are classified without logging request secrets", async () => {
  const network = createCmsRepositories(() => "https://cms.example.com", async () => { throw new Error("PRIVATE_DEBUG_DETAIL"); });
  await expect(network.news.list()).rejects.toMatchObject({ code: "CMS_NETWORK_ERROR" });
  expect(JSON.stringify(log.mock.calls)).not.toContain("PRIVATE_DEBUG_DETAIL");
  const timeout = createCmsRepositories(() => "https://cms.example.com", async (_url, options) => {
    await new Promise((_, reject) => options.signal?.addEventListener("abort", () => reject(options.signal?.reason), { once: true }));
    throw new Error("unreachable");
  }, 5);
  await expect(timeout.news.list()).rejects.toMatchObject({ code: "CMS_TIMEOUT" });
});

test("missing configuration fails at request time and homepage remains available without fake content", async () => {
  const api = createCmsRepositories(() => undefined);
  await expect(api.news.list()).rejects.toMatchObject({ code: "CMS_NOT_CONFIGURED" });
  expect(await safeLoad(async () => (await api.news.list()).items)).toEqual({ items: [], failed: true });
  expect(await client(envelope([])).news.list()).toMatchObject({ items: [], total: 0 });
});

test("paging links preserve category and malformed pages normalize safely", () => {
  expect(pageHref("/berita", 2, "pengumuman")).toBe("/berita?kategori=pengumuman&page=2");
  expect(pageHref("/berita", 1, "pengumuman")).toBe("/berita?kategori=pengumuman");
  expect(pageHref("/prestasi", 1)).toBe("/prestasi");
  for (const value of [undefined, ["2", "3"], "-1", "NaN", "2.5", "10001", "01"]) expect(readPage(value)).toBe(1);
  expect(readPage("2")).toBe(2);
  expect(lastPage({ total: 25, pageSize: 12 })).toBe(3);
});
