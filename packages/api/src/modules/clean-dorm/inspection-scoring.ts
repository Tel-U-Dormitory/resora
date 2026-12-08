import type { InspectionRatings } from "./clean-dorm.contracts";

export function inspectionScore({ bathroom, room, odor }: InspectionRatings) {
	if (bathroom === null || room === null || odor === null) return null;
	return (bathroom + room + odor) / 3;
}
