import { sendNotification, WebPushError } from "web-push";
import type { NotificationMessage } from "./notification.contracts";

export type PushConfig = {
	publicKey: string;
	privateKey: string;
	/** Alamat yang dihubungi layanan push bila ada masalah, `https:` atau `mailto:`. */
	subject: string;
};
export type PushTarget = { endpoint: string; p256dh: string; auth: string };
/** GONE: perangkatnya sudah berhenti berlangganan. RETRY: gangguan sementara. */
export type PushResult = "SENT" | "GONE" | "RETRY" | "REJECTED";
export type PushSender = (
	target: PushTarget,
	message: NotificationMessage,
) => Promise<PushResult>;

/** Batas layanan push 4096 bita setelah enkripsi. */
const MAX_BYTES = 3800;
const MAX_BODY = 700;
const DAY_SECONDS = 24 * 60 * 60;

function shorten(text: string, length: number) {
	if (text.length <= length) return text;
	const cut = text.slice(0, length);
	const space = cut.lastIndexOf(" ");
	return `${(space > length * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export function encodeMessage(message: NotificationMessage) {
	for (let length = MAX_BODY; ; length = Math.floor(length * 0.8)) {
		const payload = JSON.stringify({
			...message,
			body: shorten(message.body, length),
		});
		if (Buffer.byteLength(payload) <= MAX_BYTES || length < 40) return payload;
	}
}

export function createPushSender(config: PushConfig): PushSender {
	const vapidDetails = {
		subject: config.subject,
		publicKey: config.publicKey,
		privateKey: config.privateKey,
	};
	return async ({ endpoint, p256dh, auth }, message) => {
		try {
			await sendNotification(
				{ endpoint, keys: { p256dh, auth } },
				encodeMessage(message),
				{
					vapidDetails,
					TTL: DAY_SECONDS,
					// Tanpa ini Android menunda pengiriman saat HP sedang diam.
					urgency: "high",
					timeout: 10_000,
				},
			);
			return "SENT";
		} catch (error) {
			const status = error instanceof WebPushError ? error.statusCode : 0;
			if (status === 404 || status === 410) return "GONE";
			if (!status || status === 429 || status >= 500) return "RETRY";
			// Alamat perangkat adalah rahasia, jadi yang dicatat hanya statusnya.
			console.error("Push ditolak layanan", status);
			return "REJECTED";
		}
	};
}
