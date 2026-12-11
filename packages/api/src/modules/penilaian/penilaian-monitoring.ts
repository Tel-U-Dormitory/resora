// Pure progress model for HCO monitoring: who still has to evaluate whom.
// Only counts and names of pending evaluators are produced, never scores.
import { departmentEvaluatorRole } from "./penilaian-policy";

export type MonitoringMember = {
	userId: string;
	name: string;
	nim: string;
	departmentCode: string;
	positionCode: string;
	buildingCode: string;
};

export type MonitoringEvent = {
	periodEventId: string;
	title: string;
	category: "ANNUAL" | "MONTHLY" | "WEEKLY";
	isMandatory: boolean;
	status?: string;
	endsAt: Date;
	evaluationClosesAt?: Date | null;
	participantUserIds: string[];
	expectedTargetsByEvaluator?: ReadonlyMap<string, readonly string[]>;
};

export type PendingEvaluator = MonitoringMember & { remaining: number };

function byRemaining(a: PendingEvaluator, b: PendingEvaluator) {
	return b.remaining - a.remaining || a.name.localeCompare(b.name, "id");
}

export function buildEventProgress(
	event: MonitoringEvent,
	submissions: Array<{ evaluatorUserId: string; targetUserId: string }>,
	members: Map<string, MonitoringMember>,
	now = new Date(),
) {
	const participants = [...new Set(event.participantUserIds)];
	const participantSet = new Set(participants);
	// Inti SR evaluate the PIC without being on the event roster.
	const evaluators = [
		...new Set([
			...participants,
			...(event.expectedTargetsByEvaluator?.keys() ?? []),
		]),
	];
	const evaluatorSet = new Set(evaluators);
	const perEvaluator = new Map<string, Set<string>>();
	for (const row of submissions) {
		if (
			!evaluatorSet.has(row.evaluatorUserId) ||
			!participantSet.has(row.targetUserId) ||
			row.evaluatorUserId === row.targetUserId
		)
			continue;
		const set = perEvaluator.get(row.evaluatorUserId) ?? new Set<string>();
		set.add(row.targetUserId);
		perEvaluator.set(row.evaluatorUserId, set);
	}
	let expectedPairs = 0;
	let submittedPairs = 0;
	const pendingEvaluators: PendingEvaluator[] = [];
	for (const userId of evaluators) {
		const expectedTargets = event.expectedTargetsByEvaluator?.get(userId);
		const expectedCount = expectedTargets
			? expectedTargets.length
			: Math.max(0, participants.length - 1);
		expectedPairs += expectedCount;
		const submittedSet = perEvaluator.get(userId);
		const done = expectedTargets
			? expectedTargets.filter((t) => submittedSet?.has(t)).length
			: (submittedSet?.size ?? 0);
		submittedPairs += done;
		const remaining = Math.max(0, expectedCount - done);
		const member = members.get(userId);
		if (remaining > 0 && member)
			pendingEvaluators.push({ ...member, remaining });
	}
	const pastDeadline =
		event.evaluationClosesAt instanceof Date &&
		now.getTime() > event.evaluationClosesAt.getTime();
	return {
		periodEventId: event.periodEventId,
		title: event.title,
		category: event.category,
		isMandatory: event.isMandatory,
		endsAt: event.endsAt.toISOString(),
		evaluationClosesAt: event.evaluationClosesAt?.toISOString() ?? null,
		eventEnded:
			event.status === "CLOSED" || event.endsAt.getTime() <= now.getTime(),
		pastDeadline,
		participantCount: participants.length,
		expectedPairs,
		submittedPairs,
		pendingEvaluators: pendingEvaluators.sort(byRemaining),
	};
}

export function buildDepartmentProgress(
	activeMembers: MonitoringMember[],
	evaluatedTargetIds: ReadonlySet<string>,
) {
	const missingTargets = activeMembers.filter(
		(member) => !evaluatedTargetIds.has(member.userId),
	);
	const pending = new Map<string, PendingEvaluator>();
	const unassigned: MonitoringMember[] = [];
	for (const target of missingTargets) {
		const responsible = activeMembers.filter(
			(evaluator) =>
				evaluator.userId !== target.userId &&
				departmentEvaluatorRole(evaluator, target) === "primary",
		);
		if (!responsible.length) unassigned.push(target);
		for (const evaluator of responsible) {
			const entry = pending.get(evaluator.userId) ?? {
				...evaluator,
				remaining: 0,
			};
			entry.remaining += 1;
			pending.set(evaluator.userId, entry);
		}
	}
	return {
		targetCount: activeMembers.length,
		evaluatedCount: activeMembers.length - missingTargets.length,
		pendingEvaluators: [...pending.values()].sort(byRemaining),
		unassignedTargets: unassigned,
	};
}
