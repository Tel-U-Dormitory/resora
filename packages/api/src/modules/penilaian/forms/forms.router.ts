import { z } from "zod";
import { protectedProcedure, publicProcedure, router } from "../../../index";
import {
	createFormSchema,
	excludeFormResponseSchema,
	formIdSchema,
	formTargetResultSchema,
	listFormsSchema,
	publicFormSchema,
	publicTargetsSchema,
	restoreFormResponseSchema,
	saveFormQuestionsSchema,
	submitPublicFormSchema,
	submitSrFormSchema,
	updateFormSchema,
} from "./forms.contracts";
import {
	closeForm,
	createForm,
	deleteForm,
	excludeFormResponse,
	getForm,
	getFormResults,
	getFormTargetResult,
	getPublicForm,
	getPublicTargets,
	getSrFormTask,
	listForms,
	listMyOpenForms,
	publishForm,
	restoreFormResponse,
	saveFormQuestions,
	submitPublicForm,
	submitSrForm,
	updateForm,
} from "./forms.service";
import { enforcePublicFormLimit } from "./public-rate-limit";

export const penilaianFormsRouter = router({
	list: protectedProcedure
		.input(listFormsSchema)
		.query(({ ctx, input }) => listForms(ctx.db, ctx.identity, input)),
	get: protectedProcedure
		.input(formIdSchema)
		.query(({ ctx, input }) => getForm(ctx.db, ctx.identity, input)),
	create: protectedProcedure
		.input(createFormSchema)
		.mutation(({ ctx, input }) => createForm(ctx.db, ctx.identity, input)),
	update: protectedProcedure
		.input(updateFormSchema)
		.mutation(({ ctx, input }) => updateForm(ctx.db, ctx.identity, input)),
	saveQuestions: protectedProcedure
		.input(saveFormQuestionsSchema)
		.mutation(({ ctx, input }) =>
			saveFormQuestions(ctx.db, ctx.identity, input),
		),
	publish: protectedProcedure
		.input(formIdSchema)
		.mutation(({ ctx, input }) => publishForm(ctx.db, ctx.identity, input)),
	close: protectedProcedure
		.input(formIdSchema)
		.mutation(({ ctx, input }) => closeForm(ctx.db, ctx.identity, input)),
	remove: protectedProcedure
		.input(formIdSchema)
		.mutation(({ ctx, input }) => deleteForm(ctx.db, ctx.identity, input)),
	results: protectedProcedure
		.input(formIdSchema)
		.query(({ ctx, input }) => getFormResults(ctx.db, ctx.identity, input)),
	targetResult: protectedProcedure
		.input(formTargetResultSchema)
		.query(({ ctx, input }) =>
			getFormTargetResult(ctx.db, ctx.identity, input),
		),
	excludeResponse: protectedProcedure
		.input(excludeFormResponseSchema)
		.mutation(({ ctx, input }) =>
			excludeFormResponse(ctx.db, ctx.identity, input),
		),
	restoreResponse: protectedProcedure
		.input(restoreFormResponseSchema)
		.mutation(({ ctx, input }) =>
			restoreFormResponse(ctx.db, ctx.identity, input),
		),
	myOpenForms: protectedProcedure
		.input(z.void())
		.query(({ ctx }) => listMyOpenForms(ctx.db, ctx.identity)),
	myTask: protectedProcedure
		.input(formIdSchema)
		.query(({ ctx, input }) => getSrFormTask(ctx.db, ctx.identity, input)),
	submit: protectedProcedure
		.input(submitSrFormSchema)
		.mutation(({ ctx, input }) => submitSrForm(ctx.db, ctx.identity, input)),
});

/** No-login endpoints for external respondents; rate limited per client IP. */
export const penilaianPublicFormRouter = router({
	get: publicProcedure.input(publicFormSchema).query(async ({ ctx, input }) => {
		await enforcePublicFormLimit(ctx.db, "read", ctx.clientIp);
		return getPublicForm(ctx.db, input);
	}),
	targets: publicProcedure
		.input(publicTargetsSchema)
		.query(async ({ ctx, input }) => {
			await enforcePublicFormLimit(ctx.db, "read", ctx.clientIp);
			return getPublicTargets(ctx.db, input);
		}),
	submit: publicProcedure
		.input(submitPublicFormSchema)
		.mutation(async ({ ctx, input }) => {
			await enforcePublicFormLimit(ctx.db, "submit", ctx.clientIp);
			return submitPublicForm(ctx.db, input);
		}),
});
