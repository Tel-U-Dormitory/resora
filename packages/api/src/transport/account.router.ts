import {
	listAccounts,
	readAccount,
	updateAccount,
} from "../application/accounts";
import { protectedProcedure, router } from "../index";
import {
	accountIdSchema,
	listAccountsSchema,
	updateAccountSchema,
} from "../modules/identity/identity-accounts.public";

// Digabung ke `identity.*`. Gedung akun Dorm Team tercatat di keanggotaannya,
// sedangkan modul dt sudah bergantung pada identity.
export const accountRouter = router({
	listAccounts: protectedProcedure
		.input(listAccountsSchema)
		.query(({ ctx, input }) =>
			listAccounts(ctx.db, ctx.storage, ctx.identity, input),
		),
	account: protectedProcedure
		.input(accountIdSchema)
		.query(({ ctx, input }) =>
			readAccount(ctx.db, ctx.storage, ctx.identity, input),
		),
	updateAccount: protectedProcedure
		.input(updateAccountSchema)
		.mutation(({ ctx, input }) =>
			updateAccount(ctx.db, ctx.storage, ctx.identity, input),
		),
});
