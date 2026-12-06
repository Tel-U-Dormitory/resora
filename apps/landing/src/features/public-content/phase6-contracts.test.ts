import { expect, test } from "bun:test";
import spec from "../../../docs/phase6-public-api.openapi.json";
import { aerial, closeUps } from "@/features/site-content/story";
import { dormBuildings } from "@/features/site-content/buildings";
import {
  phase6Endpoints, toExplorerBuilding, toInfoItems, toPhotos,
  toPublicBuilding, toPublicEvent, toPublicEventDetail, toPublicResident,
  type BuildingDto, type ContentPageDto, type EventDetailDto, type PhotoTourDto,
} from "./phase6-contracts";

test("every frontend phase 6 endpoint exists in OpenAPI with anonymous GET only", () => {
  expect(Object.keys(spec.paths).sort()).toEqual(Object.values(phase6Endpoints).sort());
  for (const operation of Object.values(spec.paths)) {
    expect(Object.keys(operation)).toEqual(["get"]);
    expect(operation.get.security).toEqual([]);
    expect(operation.get.responses["200"].headers["Cache-Control"].schema.const).toBe("no-store");
  }
  // Dangling refs otherwise make the backend handoff unusable.
  const names = new Set(Object.keys(spec.components.schemas));
  for (const match of JSON.stringify(spec).matchAll(/"\$ref":"#\/components\/schemas\/([^"/]+)"/g)) {
    expect(names.has(match[1])).toBe(true);
  }
});

test("event wire nulls fit existing list/detail models and private fields are not spread", () => {
  const event = {
    slug: "test-event", title: "[TEST] Event", summary: null,
    startsAt: "2026-12-06T01:00:00Z", description: null,
    roster: ["PRIVATE"], createdByUserId: "PRIVATE", visibility: "VISIBLE",
  } satisfies EventDetailDto & { roster: string[]; createdByUserId: string; visibility: string };
  expect(toPublicEvent(event)).toEqual({ slug: event.slug, title: event.title, startsAt: event.startsAt, summary: undefined });
  expect(toPublicEventDetail(event)).toEqual({ ...toPublicEvent(event), description: undefined });
  expect(JSON.stringify(toPublicEventDetail(event))).not.toContain("PRIVATE");
});

test("SR mapping retains exactly the six public fields even with unexpected account data", () => {
  const profile = {
    slug: "test-sr", name: "[TEST] Profil", role: "Senior Resident",
    buildingSlug: "gedung-1", buildingName: "Gedung 1", periodLabel: "2026/2027",
    nim: "PRIVATE", email: "PRIVATE", phone: "PRIVATE", userId: "PRIVATE",
  };
  const result = toPublicResident(profile);
  expect(Object.keys(result).sort()).toEqual(["slug", "name", "role", "buildingSlug", "buildingName", "periodLabel"].sort());
  expect(JSON.stringify(result)).not.toContain("PRIVATE");
});

test("building DTO serves both the existing explorer and minimal SR filter without metadata loss", () => {
  const buildings: BuildingDto[] = dormBuildings.map((building, sortOrder) => ({ ...building, sortOrder }));
  expect(buildings.map(toExplorerBuilding)).toEqual(dormBuildings);
  expect(buildings.map(toPublicBuilding)).toEqual(dormBuildings.map(({ slug, name }) => ({ slug, name })));
  expect(buildings).toHaveLength(18);
});

test("fixed page slots preserve existing title/text shape, editorial plain text and empty cards", () => {
  const page = {
    slug: "asrama", sections: [
      { key: "dorm-life", intro: "[TEST] Intro", items: [{ title: "[TEST] Card", text: null }, { title: "[TEST] Literal", text: "<script>literal</script>" }] },
      { key: "sr-organization", intro: "", items: [] },
    ],
  } satisfies ContentPageDto;
  expect(toInfoItems(page.sections[0])).toEqual([{ title: "[TEST] Card", text: undefined }, { title: "[TEST] Literal", text: "<script>literal</script>" }]);
  expect(toInfoItems(page.sections[1])).toEqual([]);
});

test("photo contract preserves current narratives/focus and hero indexing without mutating input", () => {
  function wire(items: typeof aerial) {
    return items.map((photo, sortOrder) => ({ image: { url: photo.src, alt: photo.alt, width: 1600, height: 900 }, title: photo.title, narrative: photo.text, focus: photo.focus, sortOrder }));
  }
  // Existing local assets prove view-model compatibility, not public API URL validity.
  const tour = { slug: "asrama", aerial: wire(aerial).reverse(), closeUps: wire(closeUps).reverse() } satisfies PhotoTourDto;
  const original = JSON.stringify(tour);
  expect(toPhotos(tour.aerial)).toEqual(aerial);
  expect(toPhotos(tour.closeUps)).toEqual(closeUps);
  expect(JSON.stringify(tour)).toBe(original);
  expect(spec.components.schemas.PhotoTour.properties.aerial.minItems).toBe(3);
  expect(spec.components.schemas.PhotoTour.properties.closeUps.minItems).toBe(2);
  expect(toPhotos(tour.aerial)[2]).toBeDefined();
  expect(toPhotos(tour.closeUps)[1]).toBeDefined();
});
