import type { AuthConfig } from "@resora/auth";
import type { Database } from "@resora/db";
import type { z } from "zod";
import { getActiveDtMembershipsForUser } from "../modules/dt/dt.public";
import {
	getBuildingNameById,
	jakartaToday,
	type PublicIdentityCard,
	type publicIdentityCardSchema,
	resolvePublicIdentitySubject,
} from "../modules/identity/identity.public";

/**
 * Halaman scan publik. SR/DT aktif: nama, role, jabatan, gedung, periode.
 * SR/DT tidak aktif: hanya nama, role, dan status. Selain itu: tidak valid.
 */
export async function getPublicIdentityCard(
	db: Database,
	authConfig: AuthConfig | undefined,
	input: z.input<typeof publicIdentityCardSchema>,
): Promise<PublicIdentityCard> {
	const subject = await resolvePublicIdentitySubject(db, authConfig, input);
	if (subject.kind === "card") return subject.card;

	const role = "Dorm Team" as const;
	const current = await getActiveDtMembershipsForUser(
		db,
		subject.userId,
		jakartaToday(),
	);
	if (!current) return { status: "INACTIVE", name: subject.name, role };
	const building = current.buildingId
		? await getBuildingNameById(db, current.buildingId)
		: null;
	return {
		status: "ACTIVE",
		name: subject.name,
		role,
		position: null,
		workProgram: current.workProgram,
		building,
		period: current.periodName,
	};
}
