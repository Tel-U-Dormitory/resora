import { expect, test } from "bun:test";
import { compareRoomPlacement } from "./room-order";

test("sorts explicit floors and 24 sample room labels without deriving their floor or changing snapshot labels", () => {
	const labels = Array.from({ length: 24 }, (_, index) => String(401 + index));
	const sampleRooms = labels.toReversed().map((label) => ({
		floorId: "4",
		floorLabel: "Lantai 4",
		roomId: label,
		roomLabel: label,
	}));
	const rows = [
		{
			floorId: "10",
			floorLabel: "Lantai 10",
			roomId: "empty",
			roomLabel: null,
		},
		...sampleRooms,
		{
			floorId: "2",
			floorLabel: "Lantai 2",
			roomId: "historic-10",
			roomLabel: "Kamar 10",
		},
		{
			floorId: "2",
			floorLabel: "Lantai 2",
			roomId: "historic-2",
			roomLabel: "Kamar 2",
		},
	];
	expect(rows.sort(compareRoomPlacement).map((row) => row.roomLabel)).toEqual([
		"Kamar 2",
		"Kamar 10",
		...labels,
		null,
	]);
});
