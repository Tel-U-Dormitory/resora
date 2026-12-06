export type PageQuery = { page?: number; pageSize?: number };
export type ContentPageResult<T> = {
  items: readonly T[];
  page: number;
  pageSize: number;
  total: number;
};

export function readPage(value?: string | string[]) {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page <= 10_000 ? page : 1;
}

export function pageHref(path: string, page: number, category?: string) {
  const query = new URLSearchParams();
  if (category) query.set("kategori", category);
  if (page > 1) query.set("page", String(page));
  return `${path}${query.size ? `?${query}` : ""}`;
}

export function lastPage(result: { total: number; pageSize: number }) {
  return Math.min(10_000, Math.max(1, Math.ceil(result.total / result.pageSize)));
}
