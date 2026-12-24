import { protectedProcedure, router } from "../index";
import {
	updateCommitteeBonus,
	updateCommitteeBonusSchema,
} from "../modules/committee/committee.public";
import { assertEvaluationDateUnlocked } from "../modules/penilaian/penilaian.public";
import { notifyAttendanceDataChanged } from "../utils/cache-invalidation";

// Merged into `committee.*`. Composed here because the period lock belongs to
// Evaluation, which already depends on Committee.
export const committeeBonusRouter = router({
	updateBonus: protectedProcedure
		.input(updateCommitteeBonusSchema)
		.mutation(async ({ ctx, input }) => {
			const result = await updateCommitteeBonus(
				ctx.db,
				ctx.identity,
				input,
				assertEvaluationDateUnlocked,
			);
			notifyAttendanceDataChanged();
			return result;
		}),
});
