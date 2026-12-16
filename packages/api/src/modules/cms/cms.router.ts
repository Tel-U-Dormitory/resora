import { protectedProcedure, router } from "../../index";
import {
	cmsActivityListSchema,
	cmsCompleteUploadSchema,
	cmsContentIdSchema,
	cmsCreateActivitySchema,
	cmsCreateContentSchema,
	cmsDeleteContentSchema,
	cmsDeleteMediaManySchema,
	cmsDeleteMediaSchema,
	cmsListMediaSchema,
	cmsListSchema,
	cmsPhotoTourTransitionSchema,
	cmsSavePhotoTourSchema,
	cmsSaveStructuredPageSchema,
	cmsStructuredPageTransitionSchema,
	cmsTransitionSchema,
	cmsUpdateActivitySchema,
	cmsUpdateContentSchema,
	cmsUploadIntentSchema,
	cmsUpsertBuildingMetadataSchema,
	cmsVideoUploadIntentSchema,
} from "./cms.contracts";
import {
	cmsContentDetail,
	completeCmsUpload,
	createCmsContent,
	createCmsUploadIntent,
	deleteCmsContent,
	deleteCmsMedia,
	deleteCmsMediaMany,
	listCmsContents,
	listCmsMedia,
	publishCmsContent,
	retryCmsMediaSync,
	unpublishCmsContent,
	updateCmsContent,
} from "./cms.service";
import {
	cmsActivityDetail,
	completeCmsVideoUpload,
	createCmsActivity,
	createCmsVideoUploadIntent,
	listCmsActivities,
	publishCmsActivity,
	unpublishCmsActivity,
	updateCmsActivity,
} from "./cms-activities";
import {
	listCmsBuildingMetadata,
	previewCmsSeniorResidents,
	upsertCmsBuildingMetadata,
} from "./cms-directory";
import {
	getCmsPhotoTourDetail,
	publishCmsPhotoTour,
	saveCmsPhotoTour,
	unpublishCmsPhotoTour,
} from "./cms-photo-tour";
import {
	listCmsStructuredPages,
	publishCmsStructuredPage,
	saveCmsStructuredPage,
	unpublishCmsStructuredPage,
} from "./cms-structured-pages";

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
	buildings: protectedProcedure.query(({ ctx }) =>
		listCmsBuildingMetadata(ctx.db, ctx.identity),
	),
	upsertBuildingMetadata: protectedProcedure
		.input(cmsUpsertBuildingMetadataSchema)
		.mutation(({ ctx, input }) =>
			upsertCmsBuildingMetadata(ctx.db, ctx.identity, input),
		),
	seniorResidentsPreview: protectedProcedure.query(({ ctx }) =>
		previewCmsSeniorResidents(ctx.db, ctx.identity),
	),
	listMedia: protectedProcedure
		.input(cmsListMediaSchema)
		.query(({ ctx, input }) =>
			listCmsMedia(ctx.db, ctx.storage, ctx.identity, input),
		),
	deleteContent: protectedProcedure
		.input(cmsDeleteContentSchema)
		.mutation(({ ctx, input }) =>
			deleteCmsContent(ctx.db, ctx.storage, ctx.identity, input),
		),
	deleteMedia: protectedProcedure
		.input(cmsDeleteMediaSchema)
		.mutation(({ ctx, input }) =>
			deleteCmsMedia(ctx.db, ctx.storage, ctx.identity, input),
		),
	deleteMediaMany: protectedProcedure
		.input(cmsDeleteMediaManySchema)
		.mutation(({ ctx, input }) =>
			deleteCmsMediaMany(ctx.db, ctx.storage, ctx.identity, input),
		),
	photoTourDetail: protectedProcedure.query(({ ctx }) =>
		getCmsPhotoTourDetail(ctx.db, ctx.storage, ctx.identity),
	),
	savePhotoTour: protectedProcedure
		.input(cmsSavePhotoTourSchema)
		.mutation(({ ctx, input }) =>
			saveCmsPhotoTour(ctx.db, ctx.storage, ctx.identity, input),
		),
	publishPhotoTour: protectedProcedure
		.input(cmsPhotoTourTransitionSchema)
		.mutation(({ ctx, input }) =>
			publishCmsPhotoTour(ctx.db, ctx.storage, ctx.identity, input),
		),
	unpublishPhotoTour: protectedProcedure
		.input(cmsPhotoTourTransitionSchema)
		.mutation(({ ctx, input }) =>
			unpublishCmsPhotoTour(ctx.db, ctx.storage, ctx.identity, input),
		),
	pages: protectedProcedure.query(({ ctx }) =>
		listCmsStructuredPages(ctx.db, ctx.identity),
	),
	savePageSection: protectedProcedure
		.input(cmsSaveStructuredPageSchema)
		.mutation(({ ctx, input }) =>
			saveCmsStructuredPage(ctx.db, ctx.identity, input),
		),
	publishPageSection: protectedProcedure
		.input(cmsStructuredPageTransitionSchema)
		.mutation(({ ctx, input }) =>
			publishCmsStructuredPage(ctx.db, ctx.identity, input),
		),
	unpublishPageSection: protectedProcedure
		.input(cmsStructuredPageTransitionSchema)
		.mutation(({ ctx, input }) =>
			unpublishCmsStructuredPage(ctx.db, ctx.identity, input),
		),
	activities: protectedProcedure
		.input(cmsActivityListSchema)
		.query(({ ctx, input }) => listCmsActivities(ctx.db, ctx.identity, input)),
	activityDetail: protectedProcedure
		.input(cmsContentIdSchema)
		.query(({ ctx, input }) =>
			cmsActivityDetail(ctx.db, ctx.storage, ctx.identity, input.contentId),
		),
	createActivity: protectedProcedure
		.input(cmsCreateActivitySchema)
		.mutation(({ ctx, input }) =>
			createCmsActivity(ctx.db, ctx.identity, input),
		),
	updateActivity: protectedProcedure
		.input(cmsUpdateActivitySchema)
		.mutation(({ ctx, input }) =>
			updateCmsActivity(ctx.db, ctx.storage, ctx.identity, input),
		),
	publishActivity: protectedProcedure
		.input(cmsTransitionSchema)
		.mutation(({ ctx, input }) =>
			publishCmsActivity(ctx.db, ctx.storage, ctx.identity, input),
		),
	unpublishActivity: protectedProcedure
		.input(cmsTransitionSchema)
		.mutation(({ ctx, input }) =>
			unpublishCmsActivity(ctx.db, ctx.storage, ctx.identity, input),
		),
	createVideoUploadIntent: protectedProcedure
		.input(cmsVideoUploadIntentSchema)
		.mutation(({ ctx, input }) =>
			createCmsVideoUploadIntent(ctx.db, ctx.storage, ctx.identity, input),
		),
	completeVideoUpload: protectedProcedure
		.input(cmsCompleteUploadSchema)
		.mutation(({ ctx, input }) =>
			completeCmsVideoUpload(ctx.db, ctx.storage, ctx.identity, input),
		),
});
