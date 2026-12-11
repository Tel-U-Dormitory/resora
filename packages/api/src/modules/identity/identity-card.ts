import { createHmac, timingSafeEqual } from "node:crypto";
import type { AuthConfig } from "@resora/auth";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { user } from "@resora/db/schema/auth";
import {
	buildings,
	departments,
	positions,
	srProfiles,
	userProfiles,
} from "@resora/db/schema/identity";
import { srTenurePeriods } from "@resora/db/sr-tenure";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { z } from "zod";

/**
 * QR identitas SR/DT. Token bersifat permanen (dicetak), tidak disimpan di
 * database: `<userId>.<HMAC>` dengan kunci turunan BETTER_AUTH_SECRET.
 * Status aktif tidak pernah ditanam di token; dihitung ulang setiap scan.
 * Merotasi BETTER_AUTH_SECRET membuat semua QR tercetak tidak berlaku.
 */
const TOKEN_CONTEXT = "resora:identity-card:v1:";
const SIGNATURE_LENGTH = 22; // 132 bit base64url

export const publicIdentityCardSchema = z
	.object({ token: z.string().trim().min(10).max(200) })
	.strict();

function sign(secret: string, userId: string) {
	return createHmac("sha256", secret)
		.update(TOKEN_CONTEXT + userId)
		.digest("base64url")
		.slice(0, SIGNATURE_LENGTH);
}

export function createIdentityCardToken(secret: string, userId: string) {
	return `${userId}.${sign(secret, userId)}`;
}

export function verifyIdentityCardToken(
	secret: string,
	token: string,
): string | null {
	const separator = token.lastIndexOf(".");
	if (separator <= 0) return null;
	const userId = token.slice(0, separator);
	const given = Buffer.from(token.slice(separator + 1));
	const expected = Buffer.from(sign(secret, userId));
	if (given.length !== expected.length || !timingSafeEqual(given, expected))
		return null;
	return userId;
}

export function jakartaToday() {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Jakarta",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(new Date());
}

function requireAuthConfig(authConfig: AuthConfig | undefined) {
	if (!authConfig) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
	return authConfig;
}

/** QR milik pengguna yang sedang login; hanya untuk SR dan DT. */
export async function getMyIdentityCard(
	identity: ActiveIdentity,
	authConfig: AuthConfig | undefined,
) {
	if (identity.actor !== "SR" && identity.actor !== "DT")
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "IDENTITY_CARD_SR_DT_ONLY",
		});
	const config = requireAuthConfig(authConfig);
	const token = createIdentityCardToken(
		config.BETTER_AUTH_SECRET,
		identity.userId,
	);
	// CORS_ORIGIN is a sensitive config value: it is only embedded inside the
	// QR image, never returned as text. The client rebuilds the link from its
	// own origin and `path`.
	const qrDataUrl = await QRCode.toDataURL(
		`${new URL(config.CORS_ORIGIN).origin}/i/${token}`,
		{ width: 480, margin: 2, errorCorrectionLevel: "M" },
	);
	return { path: `/i/${token}`, qrDataUrl };
}

export type PublicIdentityCard =
	| {
			status: "ACTIVE";
			name: string;
			role: "Senior Resident" | "Dorm Team";
			/** SR: jabatan · departemen. DT: null (DT tidak punya jabatan). */
			position: string | null;
			/** DT: program kerja (opsional). SR: null. */
			workProgram: string | null;
			building: string | null;
			period: string | null;
	  }
	| {
			status: "INACTIVE";
			name: string;
			role: "Senior Resident" | "Dorm Team";
	  };

export type PublicIdentitySubject =
	| { kind: "card"; card: PublicIdentityCard }
	| { kind: "dt"; userId: string; name: string };

export async function getBuildingNameById(
	db: Database,
	buildingId: string,
): Promise<string | null> {
	const [row] = await db
		.select({ name: buildings.name })
		.from(buildings)
		.where(eq(buildings.id, buildingId));
	return row?.name ?? null;
}

/**
 * Resolusi subjek kartu identitas publik: SR diselesaikan langsung,
 * sedangkan DT dikembalikan ke layer aplikasi untuk digabung dengan modul DT.
 */
export async function resolvePublicIdentitySubject(
	db: Database,
	authConfig: AuthConfig | undefined,
	input: z.input<typeof publicIdentityCardSchema>,
): Promise<PublicIdentitySubject> {
	const config = requireAuthConfig(authConfig);
	const { token } = publicIdentityCardSchema.parse(input);
	const invalid = new TRPCError({
		code: "NOT_FOUND",
		message: "IDENTITY_CARD_INVALID",
	});
	const userId = verifyIdentityCardToken(config.BETTER_AUTH_SECRET, token);
	if (!userId) throw invalid;

	const [profile] = await db
		.select({
			name: user.name,
			actor: userProfiles.actor,
			isActive: userProfiles.isActive,
		})
		.from(userProfiles)
		.innerJoin(user, eq(user.id, userProfiles.userId))
		.where(eq(userProfiles.userId, userId));
	if (!profile || (profile.actor !== "SR" && profile.actor !== "DT"))
		throw invalid;

	if (profile.actor === "SR") {
		const role = "Senior Resident" as const;
		const [sr] = await db
			.select({
				department: departments.name,
				position: positions.name,
				building: buildings.name,
				periods: srTenurePeriods(srProfiles.userId),
			})
			.from(srProfiles)
			.leftJoin(departments, eq(departments.code, srProfiles.departmentCode))
			.leftJoin(positions, eq(positions.code, srProfiles.positionCode))
			.leftJoin(buildings, eq(buildings.id, srProfiles.buildingId))
			.where(eq(srProfiles.userId, userId));
		const today = jakartaToday();
		const period = sr?.periods.find(
			(row) => row.startsOn <= today && row.endsOn >= today,
		);
		if (!profile.isActive || !sr || !period)
			return {
				kind: "card",
				card: { status: "INACTIVE", name: profile.name, role },
			};
		return {
			kind: "card",
			card: {
				status: "ACTIVE",
				name: profile.name,
				role,
				position:
					[sr.position, sr.department].filter(Boolean).join(" · ") || null,
				workProgram: null,
				building: sr.building,
				period: period.name,
			},
		};
	}

	return { kind: "dt", userId, name: profile.name };
}
