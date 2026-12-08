import { expect, test } from "bun:test";
import {
	buildDepartmentProgress,
	buildEventProgress,
	type MonitoringMember,
} from "./penilaian-monitoring";
import { departmentEvaluatorRole } from "./penilaian-policy";
import { hasEventEnded } from "./penilaian-scoring.service";

function member(
	userId: string,
	departmentCode: string,
	positionCode: string,
): MonitoringMember {
	return {
		userId,
		name: userId,
		nim: userId,
		departmentCode,
		positionCode,
		buildingCode: "A",
	};
}

test("department evaluator role follows Pedoman hierarchy", () => {
	const inti = { departmentCode: "INTI", positionCode: "KETUM" };
	const kadepHco = { departmentCode: "HCO", positionCode: "KADEP" };
	const kadepRnd = { departmentCode: "RND", positionCode: "KADEP" };
	const anggotaRnd = { departmentCode: "RND", positionCode: "ANGGOTA" };
	const anggotaHco = { departmentCode: "HCO", positionCode: "ANGGOTA" };

	expect(departmentEvaluatorRole(kadepRnd, anggotaRnd)).toBe("primary");
	expect(departmentEvaluatorRole(kadepHco, anggotaRnd)).toBe("manager");
	expect(departmentEvaluatorRole(inti, kadepRnd)).toBe("primary");
	expect(departmentEvaluatorRole(kadepHco, anggotaHco)).toBe("primary");
	expect(departmentEvaluatorRole(anggotaRnd, anggotaRnd)).toBeNull();
	expect(departmentEvaluatorRole(kadepRnd, kadepHco)).toBeNull();
});

test("event progress counts pairs and lists pending evaluators", () => {
	const members = new Map(
		["a", "b", "c"].map((id) => [id, member(id, "RND", "ANGGOTA")]),
	);
	const progress = buildEventProgress(
		{
			periodEventId: "pe-1",
			title: "Event",
			category: "MONTHLY",
			isMandatory: true,
			endsAt: new Date("2026-11-01T00:00:00Z"),
			participantUserIds: ["a", "b", "c"],
		},
		[
			{ evaluatorUserId: "a", targetUserId: "b" },
			{ evaluatorUserId: "a", targetUserId: "c" },
			{ evaluatorUserId: "b", targetUserId: "a" },
			{ evaluatorUserId: "b", targetUserId: "b" },
			{ evaluatorUserId: "x", targetUserId: "a" },
		],
		members,
		new Date("2026-12-01T00:00:00Z"),
	);
	expect(progress.expectedPairs).toBe(6);
	expect(progress.submittedPairs).toBe(3);
	expect(progress.eventEnded).toBe(true);
	expect(
		progress.pendingEvaluators.map((p) => [p.userId, p.remaining]),
	).toEqual([
		["c", 2],
		["b", 1],
	]);
});

test("department progress assigns missing targets to primary evaluators", () => {
	const roster = [
		member("ketum", "INTI", "KETUM"),
		member("kadep-rnd", "RND", "KADEP"),
		member("rnd-1", "RND", "ANGGOTA"),
		member("rnd-2", "RND", "ANGGOTA"),
		member("kadep-hco", "HCO", "KADEP"),
	];
	const progress = buildDepartmentProgress(roster, new Set(["rnd-1"]));
	expect(progress.evaluatedCount).toBe(1);
	const pending = Object.fromEntries(
		progress.pendingEvaluators.map((p) => [p.userId, p.remaining]),
	);
	// kadep-rnd: rnd-2; ketum: kadep-rnd + kadep-hco; ketum has no primary evaluator except other Inti.
	expect(pending["kadep-rnd"]).toBe(1);
	expect(pending.ketum).toBe(2);
	expect(progress.unassignedTargets.map((t) => t.userId)).toEqual(["ketum"]);
});

test("event scoring opens only after the event ends", () => {
	const endsAt = new Date("2026-12-07T10:00:00Z");
	expect(hasEventEnded(endsAt, new Date("2026-12-07T09:59:59Z"))).toBe(false);
	expect(hasEventEnded(endsAt, new Date("2026-12-07T10:00:00Z"))).toBe(true);
});
