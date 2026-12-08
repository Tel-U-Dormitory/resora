import { TRPCError } from "@trpc/server";
import type { ActiveIdentity } from "../identity/identity.public";

export function requireInspector(
	identity: ActiveIdentity | null,
	buildingId?: string,
) {
	if (
		identity?.actor !== "SR" ||
		!identity.isActive ||
		(buildingId !== undefined && identity.buildingId !== buildingId)
	) {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "Akses gedung tidak diizinkan.",
		});
	}
	return identity;
}

export function isKadepAdaptif(identity: ActiveIdentity) {
	return (
		identity.actor === "SR" &&
		identity.isActive &&
		identity.departmentCode === "ADAPTIF" &&
		identity.positionCode === "KADEP"
	);
}
