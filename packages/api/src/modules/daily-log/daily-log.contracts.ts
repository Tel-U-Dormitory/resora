import { z } from "zod";
import { inlinePhotoSchema } from "../../utils/inline-photo.schema";
import { plainText } from "../../utils/plain-text";

export const POST_TOPICS = ["SERU", "TUGAS", "KEGIATAN", "BEBAS"] as const;
export type PostTopic = (typeof POST_TOPICS)[number];

const id = z.uuid();

export const savePostSchema = z
	.object({
		id: id.optional(),
		teks: plainText(0, 1000, true),
		topik: z.enum(POST_TOPICS),
		/** Kode gedung; `null` bila momennya bukan di gedung asrama. */
		gedung: z.string().min(1).max(20).nullable(),
		foto: z.array(inlinePhotoSchema).max(4),
	})
	.strict()
	.refine((post) => post.teks || post.foto.length, "MOMEN_KOSONG");
export const postIdSchema = z.object({ id }).strict();
export const likePostSchema = z.object({ id, suka: z.boolean() }).strict();
export const commentPostSchema = z
	.object({ id, teks: plainText(1, 300, true) })
	.strict();
export const removeCommentSchema = z.object({ id, komentarId: id }).strict();
