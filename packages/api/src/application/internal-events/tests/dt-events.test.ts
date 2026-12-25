import { expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import type { ActiveSrIdentity } from "@resora/auth/sr-access";
import { rosterSchema } from "../../../modules/events/event.inputs";
import { editMetadata, getEvent, listEvents } from "..";
import { fixture } from "./fixtures/event-workflow";

const sr = (
	departmentCode: string,
	positionCode: string,
	isSuperadmin = false,
): ActiveSrIdentity => ({
	userId: "synthetic-admin",
	actor: "SR",
	nim: "0000000001",
	isActive: true,
	mustChangePassword: false,
	isSuperadmin,
	departmentCode,
	positionCode,
	buildingId: randomUUID(),
});

function kegiatan(identity: ActiveSrIdentity, undangan: object) {
	const f = fixture();
	f.state.identity = identity;
	f.state.event.rosterCriteria = rosterSchema.parse(undangan);
	f.state.participants = f.state.participants.map((row, index) => ({
		...row,
		positionCode: index ? "ANGGOTA" : "DT",
	}));
	const eventId = f.state.event.id;
	return {
		detail: () => getEvent(f.db, identity, eventId),
		daftar: async () => (await listEvents(f.db, identity)).events.length,
		ubah: () =>
			editMetadata(f.db, identity, eventId, { title: "Baru", description: "" }),
	};
}

const khususDt = { allDt: true };
const campuran = { allSr: true, allDt: true };

test("kegiatan khusus DT dikelola Kadep Adaptif dan superadmin, tidak terlihat HCO dan anggota Adaptif", async () => {
	for (const identity of [sr("ADAPTIF", "KADEP"), sr("RND", "ANGGOTA", true)]) {
		const f = kegiatan(identity, khususDt);
		expect(await f.detail()).toMatchObject({
			canManage: true,
			qrAccess: { sr: false, dt: true },
		});
		expect(await f.daftar()).toBe(1);
		await f.ubah();
	}
	for (const identity of [sr("HCO", "KADEP"), sr("ADAPTIF", "ANGGOTA")]) {
		const f = kegiatan(identity, khususDt);
		await expect(f.detail()).rejects.toMatchObject({ code: "NOT_FOUND" });
		expect(await f.daftar()).toBe(0);
		await expect(f.ubah()).rejects.toMatchObject({ code: "FORBIDDEN" });
	}
});

test("kegiatan campuran dikelola HCO dengan QR SR, sedangkan Adaptif hanya memegang QR DT", async () => {
	const hco = kegiatan(sr("HCO", "KADEP"), campuran);
	expect(await hco.detail()).toMatchObject({
		canManage: true,
		qrAccess: { sr: true, dt: false },
	});
	await hco.ubah();
	const adaptif = kegiatan(sr("ADAPTIF", "KADEP"), campuran);
	expect(await adaptif.detail()).toMatchObject({
		canManage: false,
		participants: [],
		qrAccess: { sr: false, dt: true },
	});
	await expect(adaptif.ubah()).rejects.toMatchObject({
		message: "DT_EVENT_SCOPE_REQUIRED",
	});
	expect(
		await kegiatan(sr("RND", "ANGGOTA", true), campuran).detail(),
	).toMatchObject({ canManage: true, qrAccess: { sr: true, dt: true } });
});
