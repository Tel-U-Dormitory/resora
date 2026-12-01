import { protectedProcedure, router } from "../../index";
import {
	cmsCompleteUploadSchema,
	cmsContentIdSchema,
	cmsCreateContentSchema,
	cmsListSchema,
	cmsTransitionSchema,
	cmsUpdateContentSchema,
	cmsUploadIntentSchema,
} from "./cms.contracts";
import {
	cmsContentDetail,
	completeCmsUpload,
	createCmsContent,
	createCmsUploadIntent,
	listCmsContents,
	publishCmsContent,
	retryCmsMediaSync,
	unpublishCmsContent,
	updateCmsContent,
} from "./cms.service";

// Editor-only CMS procedures. Public landing-page delivery is the REST API in
// apps/server (see cms.public.ts), never these protected procedures.
export const cmsRouter = router({
	list: protectedProcedure
		.input(cmsListSchema)
		.query(({ ctx, input }) => listCmsContents(ctx.db, ctx.identity, input)),
	detail: protectedProcedure
		.input(cmsContentIdSchema)
		.query(({ ctx, input }) =>
			cmsContentDetail(ctx.db, ctx.storage, ctx.identity, input.contentId),
		),
	create: protectedProcedure
		.input(cmsCreateContentSchema)
		.mutation(({ ctx, input }) =>
			createCmsContent(ctx.db, ctx.identity, input),
		),
	update: protectedProcedure
		.input(cmsUpdateContentSchema)
		.mutation(({ ctx, input }) =>
			updateCmsContent(ctx.db, ctx.storage, ctx.identity, input),
		),
	publish: protectedProcedure
		.input(cmsTransitionSchema)
		.mutation(({ ctx, input }) =>
			publishCmsContent(ctx.db, ctx.storage, ctx.identity, input),
		),
	unpublish: protectedProcedure
		.input(cmsTransitionSchema)
		.mutation(({ ctx, input }) =>
			unpublishCmsContent(ctx.db, ctx.storage, ctx.identity, input),
		),
	createUploadIntent: protectedProcedure
		.input(cmsUploadIntentSchema)
		.mutation(({ ctx, input }) =>
			createCmsUploadIntent(ctx.db, ctx.storage, ctx.identity, input),
		),
	completeUpload: protectedProcedure
		.input(cmsCompleteUploadSchema)
		.mutation(({ ctx, input }) =>
			completeCmsUpload(ctx.db, ctx.storage, ctx.identity, input),
		),
	retryMediaSync: protectedProcedure.mutation(({ ctx }) =>
		retryCmsMediaSync(ctx.db, ctx.storage, ctx.identity),
	),
});
