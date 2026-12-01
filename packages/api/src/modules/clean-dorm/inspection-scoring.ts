import type { InspectionRatings } from "./clean-dorm.contracts";

export function inspectionScore({
	bathroom,
	room,
	mattress,
	odor,
}: InspectionRatings) {
	if (bathroom === null || room === null || mattress === null || odor === null)
		return null;
	return (bathroom + room + mattress + odor) / 4;
}
