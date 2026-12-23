import { protectedProcedure, router } from "../../index";
import {
	completeUploadSchema,
	contentIdSchema,
	createUploadSchema,
	deleteMediaSchema,
	saveBuildingsSchema,
	saveContentSchema,
	savePageSchema,
	setContentStatusSchema,
} from "./cms.contracts";
import {
	deleteContent,
	listContents,
	saveContent,
	setContentStatus,
} from "./cms-content";
import {
	readBuildings,
	readSeniorResidents,
	saveBuildings,
} from "./cms-directory";
import {
	completeUpload,
	createUpload,
	deleteMedia,
	listMedia,
} from "./cms-media";
import { readPhotoTour, savePhotoTour } from "./cms-photo-tour";
import { readInformation, saveInformation } from "./cms-structured-pages";

// Hanya untuk pengelola website. Situs publik membaca lewat REST di apps/server
// (lihat cms.public.ts), tidak pernah lewat prosedur ini.
export const cmsRouter = router({
	contents: protectedProcedure.query(({ ctx }) =>
		listContents(ctx.db, ctx.storage, ctx.identity),
	),
	media: protectedProcedure.query(({ ctx }) =>
		listMedia(ctx.db, ctx.storage, ctx.identity),
	),
	photoTour: protectedProcedure.query(({ ctx }) =>
		readPhotoTour(ctx.db, ctx.storage, ctx.identity),
	),
	information: protectedProcedure.query(({ ctx }) =>
		readInformation(ctx.db, ctx.identity),
	),
	buildings: protectedProcedure.query(({ ctx }) =>
		readBuildings(ctx.db, ctx.identity),
	),
	seniorResidents: protectedProcedure.query(({ ctx }) =>
		readSeniorResidents(ctx.db, ctx.identity),
	),
	saveContent: protectedProcedure
		.input(saveContentSchema)
		.mutation(({ ctx, input }) =>
			saveContent(ctx.db, ctx.storage, ctx.identity, input),
		),
	setContentStatus: protectedProcedure
		.input(setContentStatusSchema)
		.mutation(({ ctx, input }) =>
			setContentStatus(ctx.db, ctx.storage, ctx.identity, input),
		),
	deleteContent: protectedProcedure
		.input(contentIdSchema)
		.mutation(({ ctx, input }) =>
			deleteContent(ctx.db, ctx.storage, ctx.identity, input),
		),
	createUpload: protectedProcedure
		.input(createUploadSchema)
		.mutation(({ ctx, input }) =>
			createUpload(ctx.db, ctx.storage, ctx.identity, input),
		),
	completeUpload: protectedProcedure
		.input(completeUploadSchema)
		.mutation(({ ctx, input }) =>
			completeUpload(ctx.db, ctx.storage, ctx.identity, input),
		),
	deleteMedia: protectedProcedure
		.input(deleteMediaSchema)
		.mutation(({ ctx, input }) =>
			deleteMedia(ctx.db, ctx.storage, ctx.identity, input),
		),
	savePage: protectedProcedure
		.input(savePageSchema)
		.mutation(({ ctx, input }) =>
			input.nama === "tur"
				? savePhotoTour(ctx.db, ctx.storage, ctx.identity, input)
				: saveInformation(ctx.db, ctx.identity, input),
		),
	saveBuildings: protectedProcedure
		.input(saveBuildingsSchema)
		.mutation(({ ctx, input }) => saveBuildings(ctx.db, ctx.identity, input)),
});
