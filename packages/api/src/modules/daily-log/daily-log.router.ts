import { protectedProcedure, router } from "../../index";
import {
	commentPostSchema,
	likePostSchema,
	postIdSchema,
	removeCommentSchema,
	savePostSchema,
} from "./daily-log.contracts";
import {
	commentPost,
	likePost,
	listPosts,
	removeComment,
	removePost,
	savePost,
} from "./daily-log.service";

export const dailyLogRouter = router({
	list: protectedProcedure.query(({ ctx }) =>
		listPosts(ctx.db, ctx.storage, ctx.identity),
	),
	save: protectedProcedure
		.input(savePostSchema)
		.mutation(({ ctx, input }) =>
			savePost(ctx.db, ctx.storage, ctx.identity, input),
		),
	remove: protectedProcedure
		.input(postIdSchema)
		.mutation(({ ctx, input }) =>
			removePost(ctx.db, ctx.storage, ctx.identity, input.id),
		),
	like: protectedProcedure
		.input(likePostSchema)
		.mutation(({ ctx, input }) => likePost(ctx.db, ctx.identity, input)),
	comment: protectedProcedure
		.input(commentPostSchema)
		.mutation(({ ctx, input }) => commentPost(ctx.db, ctx.identity, input)),
	removeComment: protectedProcedure
		.input(removeCommentSchema)
		.mutation(({ ctx, input }) => removeComment(ctx.db, ctx.identity, input)),
});
