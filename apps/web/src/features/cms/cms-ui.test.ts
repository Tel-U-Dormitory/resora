import { expect, test } from "bun:test";
import { TRPCClientError } from "@trpc/client";
import {
	cmsErrorMessage,
	contentTypeLabel,
	type EditorDraftTarget,
	formatWib,
	PublishAfterCreateError,
	persistEditorDraft,
	publishEditorDraft,
	toParagraphs,
} from "./cms-ui";

test("paragraphs split on blank lines only", () => {
	expect(toParagraphs("Satu\nbaris dua\n\n  Tiga  \n\n\n")).toEqual([
		"Satu\nbaris dua",
		"Tiga",
	]);
	expect(toParagraphs("   ")).toEqual([]);
});

test("type label: category for articles, section for Prestasi", () => {
	expect(contentTypeLabel("ARTIKEL", "BERITA")).toBe("Berita");
	expect(contentTypeLabel("PRESTASI", null)).toBe("Prestasi");
});

test("dates render in WIB", () => {
	expect(formatWib("2026-11-30T03:00:00Z")).toContain("10.00");
	expect(formatWib(null)).toBe("—");
});

test("server error codes map to Indonesian guidance, unknown codes stay generic", () => {
	expect(
		cmsErrorMessage(new TRPCClientError("CMS_VERSION_CONFLICT")),
	).toContain("Muat ulang");
	expect(cmsErrorMessage(new TRPCClientError("CMS_SOMETHING_NEW"))).toBe(
		"Permintaan tidak dapat diproses. Coba lagi.",
	);
	expect(cmsErrorMessage(new Error("Gambar gagal diunggah."))).toBe(
		"Gambar gagal diunggah.",
	);
});

test("duplicate-draft regression: publish failure after create retains ID and retry does not duplicate", async () => {
	const state: { target: EditorDraftTarget | null; dirty: boolean } = {
		target: null,
		dirty: true,
	};
	let createCalls = 0;
	let updateCalls = 0;
	const publishAttempts: { contentId: string; expectedVersion: number }[] = [];

	const create = async () => {
		createCalls++;
		return { contentId: "draft-1", version: 1 };
	};
	const update = async (input: {
		contentId: string;
		expectedVersion: number;
		title: string;
	}) => {
		updateCalls++;
		return { version: input.expectedVersion + 1 };
	};

	let caught: unknown;
	try {
		await publishEditorDraft({
			target: state.target,
			dirty: state.dirty,
			payload: { title: "Judul Uji" },
			create,
			update,
			publish: async (input) => {
				publishAttempts.push(input);
				throw new TRPCClientError("CMS_STORAGE_UNAVAILABLE");
			},
			onTargetChange: (next) => {
				state.target = next;
			},
			onBaselineSynced: () => {
				state.dirty = false;
			},
		});
	} catch (error) {
		caught = error;
	}

	expect(caught).toBeInstanceOf(PublishAfterCreateError);
	expect(state.target).toEqual({ id: "draft-1", version: 1 });
	expect(state.dirty).toBe(false);
	expect(createCalls).toBe(1);

	// Retry publish with unchanged draft: must NOT call create or update again.
	const retried = await publishEditorDraft({
		target: state.target,
		dirty: state.dirty,
		payload: { title: "Judul Uji" },
		create,
		update,
		publish: async (input) => {
			publishAttempts.push(input);
			return { version: input.expectedVersion + 1 };
		},
		onTargetChange: (next) => {
			state.target = next;
		},
		onBaselineSynced: () => {
			state.dirty = false;
		},
	});

	expect(createCalls).toBe(1);
	expect(updateCalls).toBe(0);
	expect(publishAttempts).toEqual([
		{ contentId: "draft-1", expectedVersion: 1 },
		{ contentId: "draft-1", expectedVersion: 1 },
	]);
	expect(retried.target).toEqual({ id: "draft-1", version: 2 });
});

test("duplicate-draft regression: editing after failed publish updates retained draft instead of creating another", async () => {
	let target: EditorDraftTarget | null = { id: "draft-1", version: 1 };
	let createCalls = 0;
	const updates: {
		contentId: string;
		expectedVersion: number;
		title: string;
	}[] = [];
	const publishes: { contentId: string; expectedVersion: number }[] = [];

	const result = await publishEditorDraft({
		target,
		dirty: true,
		payload: { title: "Judul Diperbaiki" },
		create: async () => {
			createCalls++;
			return { contentId: "draft-2", version: 1 };
		},
		update: async (input) => {
			updates.push(input);
			return { version: 2 };
		},
		publish: async (input) => {
			publishes.push(input);
			return { version: 3 };
		},
		onTargetChange: (next) => {
			target = next;
		},
		onBaselineSynced: () => {},
	});

	expect(createCalls).toBe(0);
	expect(updates).toEqual([
		{ contentId: "draft-1", expectedVersion: 1, title: "Judul Diperbaiki" },
	]);
	expect(publishes).toEqual([{ contentId: "draft-1", expectedVersion: 2 }]);
	expect(result.target).toEqual({ id: "draft-1", version: 3 });
});

test("saving draft again after failed publish does not create duplicate draft", async () => {
	let target: EditorDraftTarget | null = { id: "draft-1", version: 1 };
	let createCalls = 0;
	let updateCalls = 0;

	const saved = await persistEditorDraft({
		target,
		dirty: false,
		payload: { title: "Judul Sama" },
		create: async () => {
			createCalls++;
			return { contentId: "draft-2", version: 1 };
		},
		update: async () => {
			updateCalls++;
			return { version: 2 };
		},
		onTargetChange: (next) => {
			target = next;
		},
		onBaselineSynced: () => {},
	});

	expect(createCalls).toBe(0);
	expect(updateCalls).toBe(0);
	expect(saved).toEqual({ id: "draft-1", version: 1, createdNow: false });
});
