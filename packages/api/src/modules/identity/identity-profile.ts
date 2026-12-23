import type { AuthConfig } from "@resora/auth";
import { type ActiveIdentity, getActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { user } from "@resora/db/schema/auth";
import {
	buildings,
	positions,
	srProfiles,
	userProfiles,
} from "@resora/db/schema/identity";
import { srTenurePeriods } from "@resora/db/sr-tenure";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import { eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { deletePhotos, photoUrl } from "../../utils/inline-photo";
import {
	createIdentityCardToken,
	jakartaToday,
	verifyIdentityCardToken,
} from "./identity-card";
import { storeProfilePhoto } from "./profile-photo";

export const changePhotoSchema = z
	.object({ foto: z.string().max(200_000).nullable() })
	.strict();

const ROLES: Record<string, string> = {
	SR: "Senior Resident",
	DT: "Dorm Team",
	DITMAWA: "Ditmawa",
	SYSTEM_ADMIN: "Superadmin",
};

function cardSecret(authConfig: AuthConfig | undefined) {
	if (!authConfig) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
	return authConfig.BETTER_AUTH_SECRET;
}

/** Bagian yang boleh dilihat siapa pun yang memindai QR; NIM dan email tidak termasuk. */
async function readCard(
	db: Database,
	storage: ObjectStorage | undefined,
	userId: string,
) {
	const [row] = await db
		.select({
			name: user.name,
			actor: userProfiles.actor,
			photoObjectKey: userProfiles.photoObjectKey,
			department: srProfiles.departmentCode,
			position: positions.name,
			building: buildings.name,
			periods: srTenurePeriods(userProfiles.userId),
		})
		.from(userProfiles)
		.innerJoin(user, eq(user.id, userProfiles.userId))
		.leftJoin(srProfiles, eq(srProfiles.userId, userProfiles.userId))
		.leftJoin(positions, eq(positions.code, srProfiles.positionCode))
		.leftJoin(buildings, eq(buildings.id, srProfiles.buildingId))
		.where(eq(userProfiles.userId, userId));
	if (!row) return null;
	const identity = await getActiveIdentity(db, userId);
	const today = jakartaToday();
	const dt = identity?.actor === "DT" ? identity : null;
	const period = dt
		? { name: dt.periodName, startsOn: dt.startsOn, endsOn: dt.endsOn }
		: (row.periods?.find(
				(item) => item.startsOn <= today && today <= item.endsOn,
			) ?? null);
	return {
		actor: row.actor,
		name: row.name,
		role: ROLES[row.actor] ?? "",
		department: row.department,
		position: row.position,
		building: dt ? (dt.buildingName ?? null) : row.building,
		period: period && {
			name: period.name,
			startsOn: period.startsOn,
			endsOn: period.endsOn,
		},
		workProgram: dt?.workProgram ?? null,
		isActive: identity !== null,
		foto: await photoUrl(storage, row.photoObjectKey),
	};
}

export async function readMyProfile(
	db: Database,
	storage: ObjectStorage | undefined,
	authConfig: AuthConfig | undefined,
	identity: ActiveIdentity,
) {
	const [card, [contact]] = await Promise.all([
		readCard(db, storage, identity.userId),
		db
			.select({ username: user.username, email: user.email })
			.from(user)
			.where(eq(user.id, identity.userId)),
	]);
	if (!card || !contact)
		throw new TRPCError({
			code: "UNAUTHORIZED",
			message: "Authentication required",
		});
	const { actor, ...profile } = card;
	return {
		...profile,
		username: contact.username ?? "",
		email: contact.email,
		kodeIdentitas:
			actor === "SR" || actor === "DT"
				? createIdentityCardToken(cardSecret(authConfig), identity.userId)
				: null,
	};
}

/** Hasil scan QR identitas, dibuka tanpa login. `null` berarti QR-nya tidak dikenali. */
export async function verifyIdentityCard(
	db: Database,
	storage: ObjectStorage | undefined,
	authConfig: AuthConfig | undefined,
	kode: string,
) {
	const userId = verifyIdentityCardToken(cardSecret(authConfig), kode);
	const card = userId ? await readCard(db, storage, userId) : null;
	if (!card || (card.actor !== "SR" && card.actor !== "DT")) return null;
	const { actor: _actor, workProgram: _workProgram, ...publicCard } = card;
	return publicCard;
}

/**
 * Foto semua orang menurut nama. Nama yang dipakai lebih dari satu orang dilewati
 * supaya fotonya tidak tertukar.
 */
export async function readProfilePhotos(
	db: Database,
	storage: ObjectStorage | undefined,
) {
	const [names, photos] = await Promise.all([
		db.select({ name: user.name }).from(user),
		db
			.select({ name: user.name, key: userProfiles.photoObjectKey })
			.from(userProfiles)
			.innerJoin(user, eq(user.id, userProfiles.userId))
			.where(isNotNull(userProfiles.photoObjectKey)),
	]);
	const uses = new Map<string, number>();
	for (const { name } of names) uses.set(name, (uses.get(name) ?? 0) + 1);
	const entries = await Promise.all(
		photos
			.filter(({ name }) => uses.get(name) === 1)
			.map(async ({ name, key }) => [name, await photoUrl(storage, key)]),
	);
	return Object.fromEntries(
		entries.filter((entry): entry is [string, string] => Boolean(entry[1])),
	);
}

export async function changeMyPhoto(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	{ foto }: z.infer<typeof changePhotoSchema>,
) {
	const { userId } = identity;
	const key = foto ? await storeProfilePhoto(storage, userId, foto) : null;
	const previous = await db.transaction(async (tx) => {
		const [profile] = await tx
			.select({ key: userProfiles.photoObjectKey })
			.from(userProfiles)
			.where(eq(userProfiles.userId, userId))
			.for("update");
		await tx
			.update(userProfiles)
			.set({ photoObjectKey: key })
			.where(eq(userProfiles.userId, userId));
		return profile?.key ?? null;
	});
	if (previous && previous !== key) await deletePhotos(storage, [previous]);
	return {};
}
