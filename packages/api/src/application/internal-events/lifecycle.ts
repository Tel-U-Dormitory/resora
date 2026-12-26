import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { TRPCError } from "@trpc/server";

import { type EventDraft, eventDraftSchema } from "../../contracts/attendance";

import * as attendanceOperations from "../../modules/attendance/attendance.public";

import {
	committeeBonusHolder,
	getCommitteeRoster,
} from "../../modules/committee/committee.public";
import { getActiveDtDirectory } from "../../modules/dt/dt.public";

import type { EventFact } from "../../modules/events/events.public";
import * as eventOperations from "../../modules/events/events.public";
import {
	resolveCommitteeRoster,
	resolveRoster,
} from "../../modules/events/events.public";
import {
	getActiveSrDirectory,
	getLiveOperationalIdentity,
} from "../../modules/identity/identity.public";
import { notifyAttendanceDataChanged } from "../../utils/cache-invalidation";
import {
	assertEventScopeOperator,
	lockedEvent,
	lockedRosterEvent,
	operator,
	requireState,
} from "./context";

export async function createEvent(
	db: Database,
	identity: ActiveIdentity,
	input: EventDraft,
) {
	await operator(db, identity);
	const draft = eventDraftSchema.parse(input);
	return db.transaction(async (tx) => {
		if (draft.committeeId)
			await getCommitteeRoster(tx, draft.committeeId, true);
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		await assertEventScopeOperator(tx, live, draft);
		return {
			eventId: await insertInternalEventDraft(tx, draft, identity.userId),
		};
	});
}

/** Changing the main event's category changes the bonus of its PIC and Kadiv. */
export async function assertMainEventCategoryEditor(
	tx: DatabaseTransaction,
	event: EventFact,
	category: EventFact["evaluationCategory"],
	actorUserId: string,
) {
	if (
		event.isCommitteeMainEvent &&
		event.committeeId &&
		category !== undefined &&
		category !== event.evaluationCategory &&
		(await committeeBonusHolder(tx, event.committeeId, actorUserId))
	)
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "COMMITTEE_BONUS_SELF_EDIT_DENIED",
		});
}

// Callers authorize the draft and validate/lock any committee before inserting.
export async function insertInternalEventDraft(
	tx: DatabaseTransaction,
	draft: EventDraft,
	actorUserId: string,
) {
	const [event] = await eventOperations.createInternalDraft(
		tx,
		draft,
		actorUserId,
	);
	if (!event) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
	await attendanceOperations.createInternalSession(tx, event.id, draft.session);
	return event.id;
}

export async function editDraft(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	input: EventDraft,
) {
	await operator(db, identity);
	const draft = eventDraftSchema.parse(input);
	return db.transaction(async (tx) => {
		const { event, session } = await lockedRosterEvent(
			tx,
			eventId,
			identity,
			draft.committeeId,
		);
		await assertEventScopeOperator(tx, identity, draft);
		requireState(event.status, "DRAFT");
		requireState(session.status, "INACTIVE");
		await assertMainEventCategoryEditor(
			tx,
			event,
			draft.evaluationCategory,
			identity.userId,
		);
		await eventOperations.replaceDraftDetails(
			tx,
			eventId,
			draft,
			(event.committeeId ?? null) !== (draft.committeeId ?? null),
		);
		await attendanceOperations.configureInternalSession(
			tx,
			eventId,
			draft.session,
		);
	});
}

export async function editMetadata(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	metadata: { title: string; description: string },
) {
	await operator(db, identity);
	return db.transaction(async (tx) => {
		const { event } = await lockedEvent(tx, eventId, identity);
		requireState(event.status, "PUBLISHED");
		await eventOperations.editPublishedMetadata(tx, eventId, metadata);
	});
}

export async function previewRoster(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	await operator(db, identity);
	return db.transaction(async (tx) => {
		const { event, committee } = await lockedRosterEvent(tx, eventId, identity);
		requireState(event.status, "DRAFT");
		const [directory, dtCandidates] = await Promise.all([
			getActiveSrDirectory(tx),
			getActiveDtDirectory(tx),
		]);
		return {
			participants: committee
				? resolveCommitteeRoster(
						directory.candidates,
						event.rosterCriteria,
						committee.members,
						undefined,
						dtCandidates,
					)
				: resolveRoster(
						directory.candidates,
						event.rosterCriteria,
						dtCandidates,
					).map((sr) => ({
						...sr,
						committeeDivision: null,
						committeePosition: null,
					})),
			invalidAssignmentCount: directory.invalidAssignmentCount,
		};
	});
}

export async function publishEvent(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	await operator(db, identity);
	return db.transaction(async (tx) => {
		const { event, session, committee } = await lockedRosterEvent(
			tx,
			eventId,
			identity,
		);
		requireState(event.status, "DRAFT");
		requireState(session.status, "INACTIVE");
		const [directory, dtCandidates] = await Promise.all([
			getActiveSrDirectory(tx, true),
			getActiveDtDirectory(tx, true),
		]);
		const roster = committee
			? resolveCommitteeRoster(
					directory.candidates,
					event.rosterCriteria,
					committee.members,
					undefined,
					dtCandidates,
				)
			: resolveRoster(directory.candidates, event.rosterCriteria, dtCandidates);
		if (roster.length)
			await eventOperations.addInvitationSnapshots(tx, eventId, roster);
		await eventOperations.publishInternalDraft(
			tx,
			eventId,
			committee?.name ?? null,
		);
		return {
			participantCount: roster.length,
			invalidAssignmentCount: directory.invalidAssignmentCount,
		};
	});
}

export async function closeEvent(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	await operator(db, identity);
	await db.transaction(async (tx) => {
		const { event, session } = await lockedEvent(tx, eventId, identity);
		requireState(event.status, "PUBLISHED");
		const now = new Date();
		await attendanceOperations.invalidateSessionChallenges(tx, session.id, now);
		await attendanceOperations.closeInternalSession(tx, session.id, now);
		await eventOperations.closePublishedEvent(tx, eventId, now);
	});
	notifyAttendanceDataChanged();
}
