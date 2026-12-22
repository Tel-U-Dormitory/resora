import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { createDb, type Database } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import { user } from "@resora/db/schema/auth";
import {
	buildings,
	srPeriodMemberships,
	srPeriods,
	srProfiles,
	userProfiles,
} from "@resora/db/schema/identity";
import { evaluationGformResponses } from "@resora/db/schema/penilaian";
import { eq, inArray } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { appRouter } from "../../../../routers";

// Same guard as penilaian.integration.test.ts: loopback scratch database only.
function scratchTarget(value: string) {
	const url = new URL(value);
	if (
		!["postgres:", "postgresql:"].includes(url.protocol) ||
		url.hostname !== "127.0.0.1" ||
		url.pathname !== "/resora_test_penilaian" ||
		!url.username ||
		!url.port ||
		url.search ||
		url.hash
	)
		throw Error("EXPLICIT_EMPTY_LOOPBACK_PENILAIAN_DATABASE_REQUIRED");
	return url;
}

const target = process.env.RESORA_PENILAIAN_TEST_DB_URL;

(target ? describe : describe.skip)(
	"penilaian custom forms on verified disposable PostgreSQL",
	() => {
		let db: Database;
		const prefix = `syn-form-${randomUUID().slice(0, 8)}`;
		const nim = (n: number) => `98${prefix.slice(-6).replace(/\D/g, "0")}${n}`;
		const ids = {
			hco: `${prefix}-hco`,
			srA1: `${prefix}-sr-a1`,
			srA2: `${prefix}-sr-a2`,
			srB: `${prefix}-sr-b`,
		};
		let periodId: string;

		const caller = (userId: string) =>
			appRouter.createCaller({
				db,
				session: { user: { id: userId } },
			} as never);
		const publicCaller = () =>
			appRouter.createCaller({
				db,
				session: null,
				clientIp: "127.0.0.1",
			} as never);

		const window = () => ({
			opensAt: new Date(Date.now() - 3_600_000).toISOString(),
			closesAt: new Date(Date.now() + 86_400_000).toISOString(),
		});
		const twentyScales = Array.from({ length: 20 }, (_, i) => ({
			kind: "SCALE_5" as const,
			title: `Indikator ${i + 1}`,
			description: null,
			required: true,
			options: null,
		}));
		const answersFor = (
			questions: Array<{ id: string; kind: string }>,
			value = 4,
		) =>
			Object.fromEntries(
				questions.map((q) => [
					q.id,
					q.kind === "PARAGRAPH" ? "Masukan" : value,
				]),
			);

		beforeAll(async () => {
			if (!target) return;
			scratchTarget(target);
			db = createDb({ DATABASE_URL: target, DB_POOL_MAX: 5 });
			await migrate(db, {
				migrationsFolder: resolve(
					import.meta.dir,
					"../../../../../../db/src/migrations",
				),
			});
			await seedOrganization(db);
			const rows = await db
				.select()
				.from(buildings)
				.where(inArray(buildings.code, ["A", "B"]));
			const buildingA = rows.find((b) => b.code === "A");
			const buildingB = rows.find((b) => b.code === "B");
			if (!buildingA || !buildingB) throw Error("FIXTURE_BUILDINGS_MISSING");

			await db.transaction(async (tx) => {
				const people = [
					[ids.hco, "Kadep HCO Form", "HCO", "KADEP", buildingA.id],
					[ids.srA1, "Anggota A Satu", "RND", "ANGGOTA", buildingA.id],
					[ids.srA2, "Anggota A Dua", "RND", "ANGGOTA", buildingA.id],
					[ids.srB, "Anggota B", "RND", "ANGGOTA", buildingB.id],
				] as const;
				await tx.insert(user).values(
					people.map(([id, name], index) => ({
						id,
						name,
						email: `${id}@synthetic.invalid`,
						username: nim(index + 1),
					})),
				);
				await tx.insert(userProfiles).values(
					people.map(([userId]) => ({
						userId,
						actor: "SR" as const,
						mustChangePassword: false,
						isActive: true,
					})),
				);
				await tx.insert(srProfiles).values(
					people.map(
						([userId, , departmentCode, positionCode, buildingId]) => ({
							userId,
							departmentCode,
							positionCode,
							buildingId,
						}),
					),
				);
				const [tenure] = await tx
					.insert(srPeriods)
					.values({
						name: `${prefix}-tenure`,
						startsOn: "2026-07-01",
						endsOn: "2027-06-30",
					})
					.returning();
				if (!tenure) throw Error("FIXTURE_TENURE_FAILED");
				await tx
					.insert(srPeriodMemberships)
					.values(people.map(([userId]) => ({ userId, periodId: tenure.id })));
				periodId = tenure.id;
			});
			const period = await caller(ids.hco).penilaian.createPeriod({
				srPeriodId: periodId,
				name: `${prefix}-Eval`,
				isActive: false,
			});
			periodId = period.id;
		});

		afterAll(async () => {
			if (db) await db.$client.end();
		});

		test("SR form: lifecycle, scope, validation, dedup and component copy", async () => {
			const hco = caller(ids.hco);
			const settings = {
				evaluationPeriodId: periodId,
				title: `${prefix} Sesama SR`,
				description: null,
				audience: "SR" as const,
				respondentRole: "SR" as const,
				targetScope: "BUILDING" as const,
				linkedComponent: "SR_MABA" as const,
				cycleNumber: 1,
				...window(),
			};
			await expect(
				caller(ids.srA1).penilaian.forms.create(settings),
			).rejects.toThrow("HCO_REQUIRED");
			const { formId } = await hco.penilaian.forms.create(settings);
			await expect(hco.penilaian.forms.publish({ formId })).rejects.toThrow(
				"minimal satu pertanyaan",
			);
			await hco.penilaian.forms.saveQuestions({
				formId,
				questions: [
					...twentyScales,
					{
						kind: "PARAGRAPH",
						title: "Masukan",
						description: null,
						required: false,
						options: null,
					},
				],
			});
			await hco.penilaian.forms.publish({ formId });
			await expect(
				hco.penilaian.forms.saveQuestions({ formId, questions: twentyScales }),
			).rejects.toThrow("FORM_LOCKED");

			const sr = caller(ids.srA1);
			const open = await sr.penilaian.forms.myOpenForms();
			expect(open.find((f) => f.id === formId)).toMatchObject({
				targetCount: 2,
				doneCount: 0,
			});
			const task = await sr.penilaian.forms.myTask({ formId });
			expect(task.targets.map((t) => t.userId).sort()).toEqual(
				[ids.hco, ids.srA2].sort(),
			);

			const answers = answersFor(task.questions);
			await expect(
				sr.penilaian.forms.submit({ formId, targetUserId: ids.srA1, answers }),
			).rejects.toThrow("FORM_SELF_EVALUATION");
			await expect(
				sr.penilaian.forms.submit({ formId, targetUserId: ids.srB, answers }),
			).rejects.toThrow("FORM_TARGET_NOT_ELIGIBLE");
			const incomplete = { ...answers };
			delete incomplete[task.questions[0]?.id ?? ""];
			await expect(
				sr.penilaian.forms.submit({
					formId,
					targetUserId: ids.srA2,
					answers: incomplete,
				}),
			).rejects.toThrow("FORM_ANSWER_INCOMPLETE");

			const stored = await sr.penilaian.forms.submit({
				formId,
				targetUserId: ids.srA2,
				answers,
			});
			expect(stored.responseId).toBeTruthy();
			await expect(
				sr.penilaian.forms.submit({ formId, targetUserId: ids.srA2, answers }),
			).rejects.toThrow("FORM_ALREADY_SUBMITTED");

			const copies = await db
				.select()
				.from(evaluationGformResponses)
				.where(eq(evaluationGformResponses.sourceReference, `FORM:${formId}`));
			expect(copies).toHaveLength(1);
			expect(copies[0]).toMatchObject({
				sourceType: "SR_MABA",
				targetUserId: ids.srA2,
				totalScore: 80,
				normalizedScore: 80,
				respondentRole: "SR",
				buildingCode: "A",
				comment: "Masukan",
			});

			// Results: aggregates for HCO, forbidden for SR.
			await expect(sr.penilaian.forms.results({ formId })).rejects.toThrow(
				"HCO_REQUIRED",
			);
			const results = await hco.penilaian.forms.results({ formId });
			expect(results).toMatchObject({ responseCount: 1, respondentCount: 1 });
			const detail = await hco.penilaian.forms.targetResult({
				formId,
				targetUserId: ids.srA2,
			});
			expect(detail.responses[0]?.respondentName).toBe("Anggota A Satu");
			expect(detail.perQuestion[0]?.average).toBe(4);

			// Exclusion removes the component copy; restore re-creates it.
			const responseId = detail.responses[0]?.id ?? "";
			await hco.penilaian.forms.excludeResponse({
				responseId,
				reason: "Uji pengecualian",
			});
			expect(
				await db
					.select()
					.from(evaluationGformResponses)
					.where(
						eq(evaluationGformResponses.sourceReference, `FORM:${formId}`),
					),
			).toHaveLength(0);
			await hco.penilaian.forms.restoreResponse({
				responseId,
				reason: "Uji pemulihan",
			});
			expect(
				await db
					.select()
					.from(evaluationGformResponses)
					.where(
						eq(evaluationGformResponses.sourceReference, `FORM:${formId}`),
					),
			).toHaveLength(1);

			await hco.penilaian.forms.close({ formId });
			await expect(
				caller(ids.hco).penilaian.forms.submit({
					formId,
					targetUserId: ids.srA2,
					answers,
				}),
			).rejects.toThrow("FORM_NOT_OPEN");
		});

		test("10, 15, 18 and 20 question forms store raw totals and 0–100 scores", async () => {
			const hco = caller(ids.hco);
			// [questions, raw total, score]; 72 of 18 questions must give 80.
			const cases = [
				[10, 42, 84],
				[15, 60, 80],
				[18, 72, 80],
				[20, 85, 85],
			] as const;
			for (const [index, [count, total, score]] of cases.entries()) {
				const { formId } = await hco.penilaian.forms.create({
					evaluationPeriodId: periodId,
					title: `${prefix} ${count} soal`,
					description: null,
					audience: "SR",
					respondentRole: "SR",
					targetScope: "BUILDING",
					linkedComponent: "SR_MABA",
					cycleNumber: index + 2,
					...window(),
				});
				await hco.penilaian.forms.saveQuestions({
					formId,
					questions: twentyScales.slice(0, count),
				});
				await hco.penilaian.forms.publish({ formId });
				const sr = caller(ids.srA1);
				const { questions } = await sr.penilaian.forms.myTask({ formId });
				await sr.penilaian.forms.submit({
					formId,
					targetUserId: ids.srA2,
					answers: Object.fromEntries(
						questions.map((q, i) => [
							q.id,
							Math.floor(total / count) + (i < total % count ? 1 : 0),
						]),
					),
				});
				const [copy] = await db
					.select()
					.from(evaluationGformResponses)
					.where(
						eq(evaluationGformResponses.sourceReference, `FORM:${formId}`),
					);
				expect(copy?.answers).toHaveLength(count);
				expect(copy).toMatchObject({
					totalScore: total,
					normalizedScore: score,
				});
				const results = await hco.penilaian.forms.results({ formId });
				expect(
					results.targets.find((t) => t.userId === ids.srA2)?.averageScore,
				).toBe(score);
				// Overlapping forms of one component must share a cycle.
				await hco.penilaian.forms.close({ formId });
			}
			// The database itself rejects a total its answers cannot reach.
			await expect(
				db
					.update(evaluationGformResponses)
					.set({ totalScore: 91 })
					.where(eq(evaluationGformResponses.cycleNumber, 4))
					.execute(),
			).rejects.toThrow();
		});

		test("external form: public access, name-only targets, NIM dedup", async () => {
			const hco = caller(ids.hco);
			const { formId } = await hco.penilaian.forms.create({
				evaluationPeriodId: periodId,
				title: `${prefix} Maba`,
				description: "Penilaian SR oleh maba",
				audience: "EXTERNAL",
				respondentRole: "MABA",
				targetScope: "BUILDING",
				linkedComponent: "NONE",
				cycleNumber: 1,
				...window(),
			});
			await hco.penilaian.forms.saveQuestions({
				formId,
				questions: [
					twentyScales[0] as (typeof twentyScales)[number],
					{
						kind: "CHOICE",
						title: "Sering bertemu SR?",
						description: null,
						required: true,
						options: ["Ya", "Tidak"],
					},
				],
			});
			const form = await hco.penilaian.forms.get({ formId });
			const token = form.publicToken ?? "";
			const pub = publicCaller();

			expect(await pub.penilaianPublicForm.get({ token })).toEqual({
				state: "NOT_FOUND",
			});
			await hco.penilaian.forms.publish({ formId });

			const view = await pub.penilaianPublicForm.get({ token });
			expect(view.state).toBe("OPEN");
			expect(
				view.state === "OPEN" && view.buildings.some((b) => b.code === "A"),
			).toBe(true);
			const targets = await pub.penilaianPublicForm.targets({
				token,
				buildingCode: "A",
			});
			expect(Object.keys(targets[0] ?? {}).sort()).toEqual(["name", "userId"]);
			expect(targets.map((t) => t.userId)).not.toContain(ids.srB);

			const questions = view.state === "OPEN" ? view.questions : [];
			const answers = Object.fromEntries(
				questions.map((q) => [q.id, q.kind === "CHOICE" ? 0 : 5]),
			);
			const submit = (respondentNim: string) =>
				pub.penilaianPublicForm.submit({
					token,
					respondentNim,
					respondentName: "Maba Sintetis",
					buildingCode: "A",
					targetUserId: ids.srA1,
					answers,
				});
			await submit("1302000001");
			await expect(submit(" 1302000001 ")).rejects.toThrow(
				"FORM_ALREADY_SUBMITTED",
			);
			await expect(submit(nim(2))).rejects.toThrow("FORM_SELF_EVALUATION");
			await expect(
				pub.penilaianPublicForm.submit({
					token,
					respondentNim: "1302000002",
					respondentName: "Maba Sintetis",
					buildingCode: "B",
					targetUserId: ids.srA1,
					answers,
				}),
			).rejects.toThrow("FORM_TARGET_NOT_ELIGIBLE");

			await hco.penilaian.forms.close({ formId });
			expect((await pub.penilaianPublicForm.get({ token })).state).toBe(
				"CLOSED",
			);
			await expect(submit("1302000003")).rejects.toThrow("FORM_NOT_OPEN");
		});

		test("overlapping linked SR/Maba forms must share one GForm cycle (Pedoman §5.4)", async () => {
			const hco = caller(ids.hco);
			const base = {
				evaluationPeriodId: periodId,
				description: null,
				targetScope: "BUILDING" as const,
				linkedComponent: "SR_MABA" as const,
				...window(),
			};
			const srForm = await hco.penilaian.forms.create({
				...base,
				title: `${prefix} Siklus SR`,
				audience: "SR",
				respondentRole: "SR",
				cycleNumber: 3,
			});
			await hco.penilaian.forms.saveQuestions({
				formId: srForm.formId,
				questions: twentyScales,
			});
			await hco.penilaian.forms.publish({ formId: srForm.formId });

			const mabaForm = await hco.penilaian.forms.create({
				...base,
				title: `${prefix} Siklus Maba`,
				audience: "EXTERNAL",
				respondentRole: "MABA",
				cycleNumber: 4,
			});
			await hco.penilaian.forms.saveQuestions({
				formId: mabaForm.formId,
				questions: twentyScales,
			});
			const rejected = hco.penilaian.forms.publish({ formId: mabaForm.formId });
			await expect(rejected).rejects.toThrow("FORM_VALIDATION:");
			await expect(
				hco.penilaian.forms.publish({ formId: mabaForm.formId }),
			).rejects.toThrow("Gunakan siklus 3");

			const draft = await hco.penilaian.forms.get({ formId: mabaForm.formId });
			await hco.penilaian.forms.update({
				formId: mabaForm.formId,
				title: draft.title,
				description: draft.description,
				audience: "EXTERNAL",
				respondentRole: "MABA",
				targetScope: "BUILDING",
				linkedComponent: "SR_MABA",
				cycleNumber: 3,
				opensAt: draft.opensAt,
				closesAt: draft.closesAt,
			});
			await hco.penilaian.forms.publish({ formId: mabaForm.formId });
			await hco.penilaian.forms.close({ formId: mabaForm.formId });
			await hco.penilaian.forms.close({ formId: srForm.formId });
		});
	},
);
