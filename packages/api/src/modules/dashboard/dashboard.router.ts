import { protectedProcedure, router } from "../../index";
import { fail } from "../../utils/errors";
import { canAccessDitmawaDashboard } from "../identity/identity.public";
import { ditmawaSummarySchema } from "./dashboard.contracts";
import { readDitmawaSummary } from "./ditmawa-summary";
import { readHighlights } from "./highlights";

export const dashboardRouter = router({
	highlights: protectedProcedure.query(({ ctx }) =>
		readHighlights(ctx.db, ctx.identity),
	),
	ditmawaSummary: protectedProcedure
		.input(ditmawaSummarySchema)
		.query(({ ctx, input }) => {
			if (!canAccessDitmawaDashboard(ctx.identity))
				fail("FORBIDDEN", "LAPORAN_BUKAN_HAK");
			return readDitmawaSummary(ctx.db, ctx.storage, input);
		}),
});
