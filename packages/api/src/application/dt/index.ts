import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { readAttendanceRecordsForUsers } from "../../modules/attendance/attendance.public";
import { listCommitteesForUsers } from "../../modules/committee/committee.public";
import { listMembers, ownMembership } from "../../modules/dt/dt.public";
import { listInvitedEventsForUsers } from "../../modules/events/events.public";

/** Jumlah keikutsertaan tiap anggota; angka saja, tanpa skor. */
async function readParticipation(db: Database, userIds: readonly string[]) {
	const ids = [...new Set(userIds)];
	const [events, committees] = ids.length
		? await Promise.all([
				listInvitedEventsForUsers(db, ids),
				listCommitteesForUsers(db, ids),
			])
		: [[], []];
	const records = events.length
		? await readAttendanceRecordsForUsers(db, ids, [
				...new Set(events.map((event) => event.eventId)),
			])
		: [];
	const attended = new Set(
		records.map((record) => `${record.userId}:${record.eventId}`),
	);
	const invitations = Map.groupBy(events, (event) => event.userId);
	const assignments = Map.groupBy(committees, (row) => row.userId);
	return (userId: string) => {
		const invited = invitations.get(userId) ?? [];
		const count = { hadir: 0, belum: 0, absen: 0 };
		for (const event of invited)
			if (attended.has(`${userId}:${event.eventId}`)) count.hadir += 1;
			else if (event.status === "CLOSED") count.absen += 1;
			else count.belum += 1;
		return {
			diundang: invited.length,
			...count,
			kepanitiaan: new Set(
				(assignments.get(userId) ?? []).map((row) => row.committeeId),
			).size,
		};
	};
}

export async function listMembersWithParticipation(
	db: Database,
	identity: ActiveIdentity,
) {
	const members = await listMembers(db, identity);
	const participation = await readParticipation(
		db,
		members.map((member) => member.userId),
	);
	return members.map(({ userId, ...member }) => ({
		...member,
		partisipasi: participation(userId),
	}));
}

export async function ownMembershipWithParticipation(
	db: Database,
	identity: ActiveIdentity,
) {
	const member = await ownMembership(db, identity);
	if (!member) return null;
	const { userId, ...own } = member;
	const participation = await readParticipation(db, [userId]);
	return { ...own, partisipasi: participation(userId) };
}
