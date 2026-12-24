import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import type { ObjectStorage } from "@resora/storage";
import type { z } from "zod";
import {
	moveMemberBuilding,
	readMemberBuildings,
} from "../../modules/dt/dt.public";
import { readBuildingDirectory } from "../../modules/identity/identity.public";
import {
	type accountIdSchema,
	type listAccountsSchema,
	listAccounts as readAccountPage,
	readAccount as readOneAccount,
	updateAccount as saveAccount,
	type updateAccountSchema,
} from "../../modules/identity/identity-accounts.public";

/** Gedung anggota Dorm Team berasal dari keanggotaannya, bukan dari profil akunnya. */
async function withDtBuildings<
	T extends {
		userId: string;
		actor: string;
		buildingCode: string | null;
		building: string | null;
	},
>(db: Database, accounts: T[]): Promise<T[]> {
	const members = accounts.filter((account) => account.actor === "DT");
	if (!members.length) return accounts;
	const [assigned, buildings] = await Promise.all([
		readMemberBuildings(
			db,
			members.map((account) => account.userId),
		),
		readBuildingDirectory(db),
	]);
	return accounts.map((account) => {
		const building = buildings.get(assigned.get(account.userId) ?? "");
		return building
			? { ...account, buildingCode: building.code, building: building.name }
			: account;
	});
}

export async function listAccounts(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.input<typeof listAccountsSchema>,
) {
	const page = await readAccountPage(db, storage, identity, input);
	return { ...page, accounts: await withDtBuildings(db, page.accounts) };
}

export async function readAccount(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof accountIdSchema>,
) {
	const account = await readOneAccount(db, storage, identity, input);
	if (!account) return null;
	const [enriched] = await withDtBuildings(db, [account]);
	return enriched ?? null;
}

export function updateAccount(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.input<typeof updateAccountSchema>,
) {
	return saveAccount(db, storage, identity, input, moveMemberBuilding);
}
