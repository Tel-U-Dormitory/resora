/** "Kadiv Acara, Dormfest +5" — satu kepanitiaan pada rincian bonus jabatan. */
export function positionBonusLabel(item: {
	committeeName: string;
	position: "PIC" | "KADIV";
	divisionName: string;
	points: number;
}) {
	const role = item.position === "PIC" ? "PIC" : `Kadiv ${item.divisionName}`;
	return `${role}, ${item.committeeName} +${item.points}`;
}
