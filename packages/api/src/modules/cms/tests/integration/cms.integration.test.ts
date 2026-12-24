import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	openScenario,
	photo,
	photoBytes,
	type Scenario,
	TEST_DB_URL,
} from "../../../../tests/scenario.fixture";
import {
	getPublishedAsramaPhotoTour,
	getPublishedCmsContent,
	getPublishedEvent,
	getPublishedStructuredPage,
	listPublicBuildings,
	listPublishedCmsContents,
} from "../../cms.public";

describe.skipIf(!TEST_DB_URL)("CMS di database uji", () => {
	let s: Scenario;
	beforeAll(async () => {
		s = await openScenario("cms");
	});
	afterAll(() => s?.close());
	const editor = () => s.as("kadepMedia").cms;
	const isi = {
		terbit: false,
		jenis: "BERITA" as const,
		judul: "Asrama Juara",
		ringkasan: "Ringkas",
		isi: "Isi berita",
		foto: [],
		video: [],
		mulai: null,
	};

	/** Alur yang sama dengan layar: minta alamat, kirim berkas, lalu selesaikan. */
	async function unggahFoto(color?: string) {
		const { id, upload } = await editor().createUpload({ tipe: "image/jpeg" });
		await s.storage.putPrivateObject(
			new URL(upload.url).pathname.slice(1),
			await photoBytes(color),
			"image/jpeg",
		);
		return editor().completeUpload({ id });
	}
	const konten = async (id: string) =>
		(await editor().contents()).find((row) => row.id === id);

	test("selain Media dan superadmin tidak bisa membuka CMS", async () => {
		await expect(s.as("kadepHco").cms.contents()).rejects.toMatchObject({
			code: "FORBIDDEN",
		});
		expect(await s.as("superadmin").cms.contents()).toEqual([]);
	});

	test("draf privat, terbit di situs, lalu ditarik beserta fotonya", async () => {
		const media = await unggahFoto();
		const { id } = await editor().saveContent({
			...isi,
			foto: [{ media: media.id, alt: "Piala" }],
		});
		const daftar = () =>
			listPublishedCmsContents(s.db, s.storage, { page: 1, pageSize: 12 });
		expect((await daftar()).items).toHaveLength(0);
		expect(s.published.size).toBe(0);
		await editor().setContentStatus({ id, status: "TERBIT" });
		const [tayang] = (await daftar()).items;
		expect(tayang).toMatchObject({ title: isi.judul });
		expect(s.published.size).toBe(1);
		expect(
			await getPublishedCmsContent(s.db, s.storage, tayang?.slug ?? ""),
		).toMatchObject({ title: isi.judul });
		await editor().setContentStatus({ id, status: "DITARIK" });
		expect((await daftar()).items).toHaveLength(0);
		expect(s.published.size).toBe(0);
		expect((await konten(id))?.status).toBe("DITARIK");
	});

	test("foto bersama tetap publik sampai pemakai terakhirnya ditarik", async () => {
		const media = await unggahFoto("#1e6bb3");
		const foto = [{ media: media.id, alt: "" }];
		const berita = await editor().saveContent({ ...isi, foto, terbit: true });
		const prestasi = await editor().saveContent({
			...isi,
			jenis: "PRESTASI",
			foto,
			terbit: true,
		});
		expect(s.published.size).toBe(1);
		await editor().setContentStatus({ id: berita.id, status: "DITARIK" });
		expect(s.published.size).toBe(1);
		await expect(
			editor().deleteMedia({ ids: [media.id] }),
		).rejects.toMatchObject({ message: "MEDIA_DIPAKAI" });
		await editor().deleteContent({ id: berita.id });
		await editor().deleteContent({ id: prestasi.id });
		expect(s.published.size).toBe(0);
		await editor().deleteMedia({ ids: [media.id] });
		expect((await editor().media()).map((row) => row.id)).not.toContain(
			media.id,
		);
	});

	test("unggahan sekali pakai dan isinya diperiksa", async () => {
		const { id, upload } = await editor().createUpload({ tipe: "image/jpeg" });
		await s.storage.putPrivateObject(
			new URL(upload.url).pathname.slice(1),
			new TextEncoder().encode("bukan gambar"),
			"image/jpeg",
		);
		await expect(editor().completeUpload({ id })).rejects.toMatchObject({
			message: "FOTO_TIDAK_VALID",
		});
		await expect(
			s.as("superadmin").cms.completeUpload({ id, cuplikan: await photo() }),
		).rejects.toMatchObject({ message: "UNGGAHAN_KEDALUWARSA" });
	});

	test("kegiatan tampil sebagai acara dengan video YouTube", async () => {
		const { id } = await editor().saveContent({
			...isi,
			jenis: "KEGIATAN",
			judul: "Malam Keakraban",
			terbit: true,
			mulai: "2026-12-15T12:00:00.000Z",
			video: [{ kode: "dQw4w9WgXcQ", media: null, judul: "Cuplikan", ket: "" }],
		});
		expect(await konten(id)).toMatchObject({ jenis: "KEGIATAN" });
		expect(
			await getPublishedEvent(s.db, s.storage, "malam-keakraban"),
		).toMatchObject({
			title: "Malam Keakraban",
			media: [{ kind: "YOUTUBE_VIDEO" }],
		});
	});

	test("tur foto: draf boleh belum lengkap, terbit harus lengkap", async () => {
		const [awan] = [await unggahFoto("#77aadd")];
		const item = (n: number) => ({
			media: awan?.id ?? "",
			alt: `Foto ${n}`,
			fokus: [50, 40] as [number, number],
			judul: `Sisi ${n}`,
			narasi: "",
		});
		const kurang = { udara: [item(1)], dekat: [] };
		await editor().savePage({ nama: "tur", isi: kurang });
		await expect(
			editor().savePage({ nama: "tur", isi: kurang, status: "TERBIT" }),
		).rejects.toMatchObject({ message: "TUR_BELUM_LENGKAP" });
		const media = await Promise.all(
			["#111111", "#222222", "#333333", "#444444", "#555555"].map((warna) =>
				unggahFoto(warna),
			),
		);
		const lengkap = media.map((row, n) => ({ ...item(n), media: row.id }));
		await editor().savePage({
			nama: "tur",
			isi: { udara: lengkap.slice(0, 3), dekat: lengkap.slice(3) },
			status: "TERBIT",
		});
		expect(await getPublishedAsramaPhotoTour(s.db, s.storage)).toMatchObject({
			aerial: { length: 3 },
			closeUps: { length: 2 },
		});
	});

	test("informasi asrama dan gedung sampai ke situs publik", async () => {
		await editor().savePage({
			nama: "kehidupan",
			isi: {
				intro: "Tinggal bersama",
				kartu: [{ judul: "Hunian", teks: "Dua orang per kamar" }],
			},
			status: "TERBIT",
		});
		expect(
			JSON.stringify(await getPublishedStructuredPage(s.db, "asrama")),
		).toContain("Dua orang per kamar");
		const gedung = await editor().buildings();
		await editor().saveBuildings({
			gedung: gedung.map(({ kode, kampus, resmi, kelompok }) => ({
				kode,
				kampus: kode === "A" ? "B99" : (kampus ?? ""),
				resmi: resmi ?? "",
				kelompok,
			})),
		});
		expect(JSON.stringify(await listPublicBuildings(s.db))).toContain("B99");
	});
});
