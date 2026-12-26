import {
	listMembersWithParticipation,
	ownMembershipWithParticipation,
} from "../application/dt";
import {
	listMemberScores,
	ownScore,
	readLeaderboard,
	setEventScore,
} from "../application/dt/scores";
import { protectedProcedure, router } from "../index";
import {
	assignMemberSchema,
	extendMemberSchema,
	leaderboardSchema,
	memberIdSchema,
	memberReasonSchema,
	saveCandidateSchema,
	scoreQuarterSchema,
	setEventScoreSchema,
} from "../modules/dt/dt.contracts";
import {
	activateMember,
	archiveMember,
	assignMember,
	endMember,
	extendMember,
	rejectCandidate,
	resetMemberPassword,
	saveCandidate,
} from "../modules/dt/dt.public";

export const dtRouter = router({
	list: protectedProcedure.query(({ ctx }) =>
		listMembersWithParticipation(ctx.db, ctx.identity),
	),
	mine: protectedProcedure.query(({ ctx }) =>
		ownMembershipWithParticipation(ctx.db, ctx.identity),
	),
	scores: protectedProcedure
		.input(scoreQuarterSchema)
		.query(({ ctx, input }) =>
			listMemberScores(ctx.db, ctx.identity, input.triwulan),
		),
	myScore: protectedProcedure
		.input(scoreQuarterSchema)
		.query(({ ctx, input }) => ownScore(ctx.db, ctx.identity, input.triwulan)),
	leaderboard: protectedProcedure
		.input(leaderboardSchema)
		.query(({ ctx, input }) => readLeaderboard(ctx.db, ctx.identity, input)),
	setEventScore: protectedProcedure
		.input(setEventScoreSchema)
		.mutation(({ ctx, input }) => setEventScore(ctx.db, ctx.identity, input)),
	save: protectedProcedure
		.input(saveCandidateSchema)
		.mutation(({ ctx, input }) =>
			saveCandidate(ctx.db, ctx.identity, ctx.authConfig, input),
		),
	activate: protectedProcedure
		.input(memberIdSchema)
		.mutation(({ ctx, input }) =>
			activateMember(ctx.db, ctx.identity, ctx.authConfig, input.id),
		),
	reject: protectedProcedure
		.input(memberReasonSchema)
		.mutation(({ ctx, input }) => rejectCandidate(ctx.db, ctx.identity, input)),
	assign: protectedProcedure
		.input(assignMemberSchema)
		.mutation(({ ctx, input }) => assignMember(ctx.db, ctx.identity, input)),
	extend: protectedProcedure
		.input(extendMemberSchema)
		.mutation(({ ctx, input }) =>
			extendMember(ctx.db, ctx.identity, ctx.authConfig, input),
		),
	resetPassword: protectedProcedure
		.input(memberIdSchema)
		.mutation(({ ctx, input }) =>
			resetMemberPassword(ctx.db, ctx.identity, ctx.authConfig, input.id),
		),
	end: protectedProcedure
		.input(memberReasonSchema)
		.mutation(({ ctx, input }) => endMember(ctx.db, ctx.identity, input)),
	archive: protectedProcedure
		.input(memberReasonSchema)
		.mutation(({ ctx, input }) => archiveMember(ctx.db, ctx.identity, input)),
});
