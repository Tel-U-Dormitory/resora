const numericLabels = new Intl.Collator("id-ID", { numeric: true });

type RoomPlacement = {
	floorId: string;
	floorLabel: string;
	roomId: string | null;
	roomLabel: string | null;
};

export function compareRoomPlacement(a: RoomPlacement, b: RoomPlacement) {
	return (
		numericLabels.compare(a.floorLabel, b.floorLabel) ||
		a.floorId.localeCompare(b.floorId) ||
		numericLabels.compare(a.roomLabel ?? "", b.roomLabel ?? "") ||
		(a.roomId ?? "").localeCompare(b.roomId ?? "")
	);
}
