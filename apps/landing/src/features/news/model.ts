export type PublicImage = { url: string; alt: string; width: number; height: number };

import type { ContentPageResult, PageQuery } from "@/features/public-content/pagination";

export type PublicNewsSummary = {
  slug: string;
  title: string;
  summary?: string;
  publishedAt?: string;
  thumbnail?: PublicImage;
};

export type PublicNews = PublicNewsSummary & { body: string; gallery?: readonly PublicImage[] };

export interface NewsRepository {
  list(query?: PageQuery): Promise<ContentPageResult<PublicNewsSummary>>;
  find(slug: string): Promise<PublicNews | undefined>;
}
