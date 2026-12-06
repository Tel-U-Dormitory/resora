import type { AchievementRepository } from "@/features/achievements/model";
import type { AnnouncementRepository } from "@/features/announcements/model";
import type { NewsRepository, PublicImage } from "@/features/news/model";
import type { PageQuery } from "./pagination";

// Transport is dependency-injected for contract tests. The public entry point
// source.server.ts enforces server-only and supplies configuration at request time.
export class CmsSourceError extends Error {
  constructor(public readonly code: string, public readonly status?: number) {
    super("Konten belum dapat dimuat saat ini.");
    this.name = "CmsSourceError";
  }
}

function invalid(): never {
  console.error("[cms] invalid public response", { code: "CMS_INVALID_RESPONSE" });
  throw new CmsSourceError("CMS_INVALID_RESPONSE");
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid();
  return value as Record<string, unknown>;
}
function text(value: unknown, allowEmpty = false): string {
  if (typeof value !== "string" || (!allowEmpty && !value.trim())) return invalid();
  return value;
}
function nullableText(value: unknown) { return value === null ? undefined : text(value, true); }
function date(value: unknown) {
  if (value === null) return undefined;
  const result = text(value);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(result) || !/(?:Z|[+-]\d{2}:\d{2})$/.test(result) || !Number.isFinite(Date.parse(result))) return invalid();
  return result;
}
function image(value: unknown): PublicImage | undefined {
  if (value === null) return undefined;
  const input = record(value);
  const url = new URL(text(input.url));
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return invalid();
  if (!Number.isSafeInteger(input.width) || Number(input.width) <= 0 || !Number.isSafeInteger(input.height) || Number(input.height) <= 0) return invalid();
  return { url: url.href, alt: text(input.alt, true), width: Number(input.width), height: Number(input.height) };
}
const categories = ["BERITA", "DOKUMENTASI", "PENGUMUMAN", "KEHIDUPAN_ASRAMA", "ORGANISASI_SR"];
function summary(value: unknown) {
  const input = record(value);
  const slug = text(input.slug);
  if (slug.length > 240 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return invalid();
  const section = text(input.section);
  if (section === "PRESTASI" ? input.category !== null : section !== "ARTIKEL" || !categories.includes(String(input.category))) return invalid();
  date(text(input.updatedAt));
  return {
    slug, section, category: input.category,
    title: text(input.title), summary: nullableText(input.summary),
    publishedAt: date(input.publishedAt), thumbnail: image(input.coverImage),
  };
}
function toCard(item: ReturnType<typeof summary>) {
  return { slug: item.slug, title: item.title, summary: item.summary, publishedAt: item.publishedAt, thumbnail: item.thumbnail };
}

export function createCmsRepositories(getBaseUrl: () => string | undefined, fetcher: (url: string, options: RequestInit) => Promise<Response> = fetch, timeoutMs = 5_000): {
  news: NewsRepository; announcements: AnnouncementRepository; achievements: AchievementRepository;
} {
  async function request(path: string, query?: URLSearchParams, detail = false) {
    try {
      const configured = getBaseUrl();
      if (!configured) throw new CmsSourceError("CMS_NOT_CONFIGURED");
      let base: URL;
      try { base = new URL(configured); } catch { throw new CmsSourceError("CMS_CONFIG_INVALID"); }
      if (!["http:", "https:"].includes(base.protocol) || base.username || base.password || base.search || base.hash) throw new CmsSourceError("CMS_CONFIG_INVALID");
      const url = `${base.href.replace(/\/$/, "")}/${path}${query ? `?${query}` : ""}`;
      const response = await fetcher(url, { headers: { Accept: "application/json" }, cache: "no-store", credentials: "omit", redirect: "error", signal: AbortSignal.timeout(timeoutMs) });
      if (detail && response.status === 404) return undefined;
      if (!response.ok) throw new CmsSourceError("CMS_HTTP_ERROR", response.status);
      try { return await response.json() as unknown; }
      catch (error) {
        if (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name)) throw error;
        return invalid();
      }
    } catch (error) {
      const failure = error instanceof CmsSourceError ? error : new CmsSourceError(error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name) ? "CMS_TIMEOUT" : "CMS_NETWORK_ERROR");
      console.error("[cms] upstream request failed", { code: failure.code, status: failure.status });
      throw failure;
    }
  }

  async function list(filter: Record<string, string>, accepts: (item: ReturnType<typeof summary>) => boolean, query: PageQuery = {}) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 12;
    if (!Number.isSafeInteger(page) || page < 1 || page > 10_000 || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 50) throw new CmsSourceError("CMS_QUERY_INVALID");
    try {
      const payload = record(await request("contents", new URLSearchParams({ ...filter, page: String(page), pageSize: String(pageSize) })));
      if (!Array.isArray(payload.items) || payload.page !== page || payload.pageSize !== pageSize || !Number.isSafeInteger(payload.total) || Number(payload.total) < payload.items.length || payload.items.length > pageSize) return invalid();
      const items = payload.items.map(summary);
      if (!items.every(accepts)) return invalid();
      return { items, page, pageSize, total: Number(payload.total) };
    } catch (error) {
      if (error instanceof CmsSourceError) throw error;
      return invalid();
    }
  }
  const isNews = (item: ReturnType<typeof summary>) => item.section === "ARTIKEL" && ["BERITA", "DOKUMENTASI"].includes(String(item.category));
  return {
    news: {
      async list(query) {
        const result = await list({ section: "ARTIKEL", categories: "BERITA,DOKUMENTASI" }, isNews, query);
        return { ...result, items: result.items.map(toCard) };
      },
      async find(slug) {
        if (slug.length > 240 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return undefined;
        try {
          const raw = await request(`contents/${encodeURIComponent(slug)}`, undefined, true);
          if (raw === undefined) return undefined;
          const item = summary(raw);
          if (item.slug !== slug) return invalid();
          if (!isNews(item)) return undefined;
          const detail = record(raw);
          if (!Array.isArray(detail.images)) return invalid();
          return { ...toCard(item), body: text(detail.body), gallery: detail.images.map((value) => image(value) ?? invalid()) };
        } catch (error) {
          if (error instanceof CmsSourceError) throw error;
          return invalid();
        }
      },
    },
    announcements: {
      async list(query) {
        const result = await list({ section: "ARTIKEL", category: "PENGUMUMAN" }, (item) => item.section === "ARTIKEL" && item.category === "PENGUMUMAN", query);
        return { ...result, items: result.items.map((item) => ({ slug: item.slug, title: item.title, summary: text(item.summary), publishedAt: item.publishedAt })) };
      },
    },
    achievements: {
      async list(query) {
        const result = await list({ section: "PRESTASI" }, (item) => item.section === "PRESTASI" && item.category === null, query);
        return { ...result, items: result.items.map(toCard) };
      },
    },
  };
}
