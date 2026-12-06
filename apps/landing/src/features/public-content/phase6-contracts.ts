// Consumer contract for phase 6. These endpoints are targets for the backend;
// they are not connected to source.server.ts until backend implementation exists.
import type { PublicEvent } from "@/features/events/model";
import type { PublicImage } from "@/features/news/model";
import type { PublicBuilding, PublicSeniorResident } from "@/features/senior-residents/model";
import type { InfoItem } from "@/features/site-content/content";
import type { Photo } from "@/features/site-content/story";
import type { ContentPageResult, PageQuery } from "./pagination";

export const phase6Endpoints = {
  events: "/api/public/events",
  event: "/api/public/events/{slug}",
  seniorResidents: "/api/public/senior-residents",
  buildings: "/api/public/buildings",
  page: "/api/public/cms/pages/{slug}",
  photoTour: "/api/public/cms/photo-tours/asrama",
} as const;

export type EventListQuery = PageQuery;
export type SeniorResidentListQuery = { building?: string };
export type EventSummaryDto = {
  slug: string;
  title: string;
  summary: string | null;
  startsAt: string;
};
export type EventDetailDto = EventSummaryDto & { description: string | null };
export type EventListDto = ContentPageResult<EventSummaryDto>;
export type SeniorResidentListDto = { items: readonly PublicSeniorResident[] };

// Rich enough for the existing explorer, as well as the SR building filter.
export type BuildingDto = PublicBuilding & {
  campusCode: string;
  officialName: string;
  group: "Putra" | "Putri";
  sortOrder: number;
};
export type BuildingListDto = { items: readonly BuildingDto[] };
export type InfoItemDto = { title: string; text: string | null };
export type PageSectionDto<Key extends string> = {
  key: Key;
  intro: string;
  items: readonly InfoItemDto[];
};
export type DormitoryPageDto = {
  slug: "asrama";
  sections: readonly [PageSectionDto<"dorm-life">, PageSectionDto<"sr-organization">];
};
export type SeniorResidentPageDto = {
  slug: "senior-resident";
  sections: readonly [PageSectionDto<"sr-roles">];
};
export type ContentPageDto = DormitoryPageDto | SeniorResidentPageDto;
export type PhotoTourItemDto = {
  image: PublicImage;
  title: string;
  narrative: string;
  focus: string;
  sortOrder: number;
};
export type PhotoTourDto = {
  slug: "asrama";
  aerial: readonly PhotoTourItemDto[];
  closeUps: readonly PhotoTourItemDto[];
};

// Map validated wire DTOs to the existing view models. Explicit projections
// prevent accidental field spreading if a future backend adds internal data.
export function toPublicEvent(item: EventSummaryDto): PublicEvent {
  return { slug: item.slug, title: item.title, summary: item.summary ?? undefined, startsAt: item.startsAt };
}
export function toPublicEventDetail(item: EventDetailDto): PublicEvent {
  return { ...toPublicEvent(item), description: item.description ?? undefined };
}
export function toPublicResident(item: PublicSeniorResident): PublicSeniorResident {
  return {
    slug: item.slug, name: item.name, role: item.role,
    buildingSlug: item.buildingSlug, buildingName: item.buildingName, periodLabel: item.periodLabel,
  };
}
export function toPublicBuilding(item: BuildingDto): PublicBuilding {
  return { slug: item.slug, name: item.name };
}
export function toExplorerBuilding(item: BuildingDto) {
  return { slug: item.slug, name: item.name, campusCode: item.campusCode, officialName: item.officialName, group: item.group };
}
export function toInfoItems(section: PageSectionDto<string>): InfoItem[] {
  return section.items.map((item) => ({ title: item.title, text: item.text ?? undefined }));
}
export function toPhotos(items: readonly PhotoTourItemDto[]): Photo[] {
  return [...items].sort((a, b) => a.sortOrder - b.sortOrder).map((item) => ({
    src: item.image.url, alt: item.image.alt, focus: item.focus, title: item.title, text: item.narrative,
  }));
}
