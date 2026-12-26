import type { Database, DatabaseTransaction } from "@resora/db";
import { type ActiveDtCandidate, readActiveDtDirectory } from "./dt-directory";

export {
	activateMember,
	archiveMember,
	assignMember,
	endMember,
	extendMember,
	listLeaderboardMembers,
	listMembers,
	moveMemberBuilding,
	ownMembership,
	readMemberBuildings,
	rejectCandidate,
	resetMemberPassword,
	saveCandidate,
} from "./dt.service";
export {
	type ActiveDtCandidate,
	countCandidates,
	getAllDtUserIds,
} from "./dt-directory";
export { rankScores, scoreAttendance } from "./dt-score";

export async function getActiveDtDirectory(
	db: Database | DatabaseTransaction,
	lock = false,
): Promise<ActiveDtCandidate[]> {
	return readActiveDtDirectory(db, lock);
}

export async function getActiveDtCandidate(
	db: Database | DatabaseTransaction,
	userId: string,
): Promise<ActiveDtCandidate | null> {
	const rows = await readActiveDtDirectory(db, true, userId);
	return rows[0] ?? null;
}
