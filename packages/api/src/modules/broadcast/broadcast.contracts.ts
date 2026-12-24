import { z } from "zod";
import { plainText } from "../../utils/plain-text";

/** INBOX: kabar pengurus. SISTEM: info aplikasi dari superadmin, dibaca semua akun. */
export const BROADCAST_CHANNELS = ["INBOX", "SISTEM"] as const;
export type BroadcastChannel = (typeof BROADCAST_CHANNELS)[number];

const channel = z.enum(BROADCAST_CHANNELS);
const id = z.uuid();
const content = {
	title: plainText(1, 150),
	content: plainText(1, 5000, true),
	linkUrl: z
		.string()
		.trim()
		.max(2048)
		// Alamat berawalan / membuka halaman RESORA sendiri.
		.regex(/^(https?:\/\/\S+|\/([^/\s]\S*)?)$/i)
		.nullable(),
	/** Lama tayang dalam hari, dihitung sejak pertama terbit. */
	hari: z.number().int().min(1).max(7),
};

export const listBroadcastsSchema = z
	.object({
		jenis: channel.default("INBOX"),
		view: z.enum(["ACTIVE", "HISTORY"]).default("ACTIVE"),
		limit: z.number().int().min(1).max(100).default(20),
		offset: z.number().int().min(0).max(1_000_000).default(0),
	})
	.strict();
export const createBroadcastSchema = z
	.object({ jenis: channel, ...content })
	.strict();
export const updateBroadcastSchema = z.object({ id, ...content }).strict();
export const broadcastIdSchema = z.object({ id }).strict();
