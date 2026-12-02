import { z } from "zod";

// Ditmawa institutional oversight dashboard (read-only). Section states are explicit
// so a source without a backend is never rendered as zero or as sample data.
export const DITMAWA_SECTIONS = [
	"organization",
	"activities",
	"timeline",
	"attendance",
	"performance",
	"points",
	"socialIssues",
	"violations",
	"cleanliness",
	"dailyMinutes",
	"externalEvaluation",
] as const;
export type DitmawaSection = (typeof DITMAWA_SECTIONS)[number];

export type SectionResult<T> =
	| { state: "ready"; data: T }
	| { state: "empty"; message: string }
	| { state: "unavailable"; message: string }
	| { state: "coming_soon"; message: string }
	| { state: "error"; message: string };

export type DashboardPeriod = {
	id: string;
	name: string;
	startsOn: string;
	endsOn: string;
};

const uuid = z.uuid();

export const ditmawaPeriodInput = z
	.object({ periodId: uuid.optional() })
	.strict();
export type DitmawaPeriodInput = z.infer<typeof ditmawaPeriodInput>;

export const ditmawaPagedInput = z
	.object({
		periodId: uuid.optional(),
		page: z.number().int().min(1).max(10_000).default(1),
		pageSize: z.number().int().min(1).max(50).default(10),
	})
	.strict();
export type DitmawaPagedInput = z.infer<typeof ditmawaPagedInput>;
