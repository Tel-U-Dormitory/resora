import { z } from "zod";

// Terpisah dari pengolah gambarnya supaya kontrak yang memakainya tetap aman dibuka di browser.

export const MAX_INLINE_PHOTO_BYTES = 1024 * 1024;

export const inlinePhotoSchema = z.object({
	id: z.uuid().optional(),
	url: z.string().max(Math.ceil((MAX_INLINE_PHOTO_BYTES * 4) / 3) + 64),
	rasio: z.number().positive().optional(),
});
export type InlinePhoto = z.infer<typeof inlinePhotoSchema>;
