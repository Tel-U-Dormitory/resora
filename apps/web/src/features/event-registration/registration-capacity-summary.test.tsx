import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import {
	capacityBelowRegistrations,
	configurationMatchesScope,
	emptyRegistration,
	parseRegistrationDraft,
} from "./configuration-model";
import { RegistrationCapacitySummary } from "./registration-capacity-summary";

test("limited capacity shows zero registrations and uses the server's remaining quota", () => {
	const empty = renderToStaticMarkup(
		<RegistrationCapacitySummary
			capacity={12}
			registrationCount={0}
			remainingCapacity={12}
		/>,
	);
	expect(empty).toContain("Pendaftar aktif");
	expect(empty).toContain(">0</dd>");
	expect(empty).toContain('value="0"');
	expect(empty).toContain('max="12"');
	expect(empty).not.toContain("Kuota penuh");
	const full = renderToStaticMarkup(
		<RegistrationCapacitySummary
			capacity={12}
			registrationCount={12}
			remainingCapacity={0}
		/>,
	);
	expect(full).toContain("Kuota penuh");
	expect(full).toContain(">0</dd>");
	expect(full).not.toContain("Pendaftaran dibuka");
});

test("unlimited capacity displays its count without utilization or a full indicator", () => {
	const html = renderToStaticMarkup(
		<RegistrationCapacitySummary
			capacity={null}
			registrationCount={2}
			remainingCapacity={null}
		/>,
	);
	expect(html).toContain("Tanpa batas kuota");
	expect(html).toContain(">2</dd>");
	expect(html).not.toContain("<progress");
	expect(html).not.toContain("Kuota penuh");
});

test("capacity validation uses the current active count without changing the selected quota mode", () => {
	const draft = { ...emptyRegistration, limited: true, capacity: "3" };
	expect(parseRegistrationDraft(draft, undefined, 3).config?.capacity).toBe(3);
	expect(parseRegistrationDraft(draft, undefined, 4).errors.capacity).toBe(
		capacityBelowRegistrations,
	);
	expect(draft.capacity).toBe("3");
	expect(
		parseRegistrationDraft({ ...draft, limited: false }, undefined, 4).config
			?.capacity,
	).toBeNull();
});

test("configuration data must match both the selected event and the authorized department", () => {
	const config = {
		eventId: "a75ecfef-13a5-4d72-a719-ae8e725785da",
		departmentCode: "RND",
	};
	expect(
		configurationMatchesScope(config, config.eventId.toUpperCase(), "RND"),
	).toBe(true);
	expect(configurationMatchesScope(config, config.eventId, "HCO")).toBe(false);
	expect(configurationMatchesScope(config, "different-event", "RND")).toBe(
		false,
	);
});
