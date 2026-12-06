import "server-only";
import type { EventRepository } from "@/features/events/model";
import { createCmsRepositories } from "./cms-client";
import { fixturesEnabled, slugRepository } from "./repository";

async function sourceFor<T>(select: (fixtures: typeof import("./fixtures")) => T[]): Promise<T[]> {
  if (!fixturesEnabled(process.env.NODE_ENV, process.env.PUBLIC_CONTENT_FIXTURES)) return [];
  return select(await import("./fixtures"));
}

// Events remain outside CMS integration; no fixture fallback is used for CMS.
export const events: EventRepository = slugRepository(() => sourceFor((fixtures) => fixtures.fixtureEvents()));
export const { news, announcements, achievements } = createCmsRepositories(() => process.env.CMS_API_BASE_URL);
