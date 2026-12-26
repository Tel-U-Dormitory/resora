import type {
	DtAsas,
	EventActivityClassification,
	EventEvaluationCategory,
} from "@resora/db/schema/events";
import type { z } from "zod";
import type { rosterSchema } from "./event.inputs";

export type RosterCriteria = z.output<typeof rosterSchema>;
export type EventVisibility = "VISIBLE" | "HIDDEN" | "ARCHIVED";
export type { EventActivityClassification };
export type EventFact = {
	id: string;
	title: string;
	description: string;
	createdByUserId: string;
	status: "DRAFT" | "PUBLISHED" | "CLOSED";
	visibility: EventVisibility;
	startsAt: Date;
	endsAt: Date;
	rosterCriteria: RosterCriteria;
	organizationContext: "SR" | "COMMITTEE";
	committeeId: string | null;
	snapshotCommitteeName: string | null;
	attendanceScoringMode: "INCLUDED" | "EXCLUDED" | null;
	/** Pedoman §7.1–7.2 activity type; decides the attendance maximum points. */
	activityClassification?: EventActivityClassification;
	/** Pedoman §10.3.6; null until someone chooses it. */
	evaluationCategory?: EventEvaluationCategory | null;
	isCommitteeMainEvent?: boolean;
	dtAsas?: DtAsas | null;
	dtPoints?: number | null;
	publishedAt: Date | null;
	closedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
};
export type InvitationFact = {
	eventId: string;
	userId: string;
	nim: string;
	name: string;
	departmentCode: string;
	positionCode: string;
	buildingCode: string;
	buildingName: string;
	committeeDivision: string | null;
	committeePosition: string | null;
	invitedAt: Date;
};
export type EventEditAuditState = {
	title: string;
	description: string;
	startsAt: string;
	endsAt: string;
	rosterCriteria?: RosterCriteria;
	evaluationCategory?: EventEvaluationCategory | null;
	// Audit snapshot of the session configuration at edit time (owned by Attendance).
	session?: {
		centerLat: number;
		centerLng: number;
		geofenceRadiusM: number;
		lateGraceMinutes: number;
		qrTtlMinutes: number;
	};
	participants?: {
		count: number;
		addedUserIds?: string[];
		removedUserIds?: string[];
	};
};
export type EventAuditEvidence = {
	eventId: string;
	actorUserId: string;
	reason: string;
	action:
		| "PUBLISHED_CONFIGURATION_EDITED"
		| "PUBLISHED_DETAILS_EDITED"
		| "CLOSED_METADATA_EDITED"
		| "EVENT_HIDDEN"
		| "EVENT_UNHIDDEN"
		| "EVENT_ARCHIVED"
		| "EVENT_RESTORED"
		| "ATTENDANCE_SCORING_MODE_CHANGED"
		| "DT_SCORE_CHANGED";
	beforeState:
		| EventEditAuditState
		| { visibility: EventVisibility }
		| {
				attendanceScoringMode: EventFact["attendanceScoringMode"];
				activityClassification?: EventActivityClassification;
		  }
		| { dtAsas: DtAsas | null; dtPoints: number | null };
	afterState:
		| EventEditAuditState
		| { visibility: EventVisibility }
		| {
				attendanceScoringMode: EventFact["attendanceScoringMode"];
				activityClassification?: EventActivityClassification;
		  }
		| { dtAsas: DtAsas | null; dtPoints: number | null };
};
