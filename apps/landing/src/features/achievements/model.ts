import type { PublicNewsSummary } from "@/features/news/model";
import type { ContentPageResult, PageQuery } from "@/features/public-content/pagination";

// Same public summary fields; achievements have no detail route in this release.
export type PublicAchievement = PublicNewsSummary;
export interface AchievementRepository {
  list(query?: PageQuery): Promise<ContentPageResult<PublicAchievement>>;
}
