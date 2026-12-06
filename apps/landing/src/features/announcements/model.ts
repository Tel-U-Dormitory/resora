import type { ContentPageResult, PageQuery } from "@/features/public-content/pagination";

export type PublicAnnouncement = {
  slug?: string;
  title: string;
  summary: string;
  publishedAt?: string;
};

export interface AnnouncementRepository {
  list(query?: PageQuery): Promise<ContentPageResult<PublicAnnouncement>>;
}
