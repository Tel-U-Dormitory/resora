import type { ObjectStorage } from "@resora/storage";
import { photoDigest, storeInlinePhoto } from "../../utils/inline-photo";

/** Foto profil dipotong 320 x 320 px di perangkat, jadi 120 KB sudah longgar. */
const MAX_PHOTO_BYTES = 120 * 1024;

export async function storeProfilePhoto(
	storage: ObjectStorage | undefined,
	userId: string,
	dataUrl: string,
) {
	const key = `identity/photos/${userId}/${photoDigest(dataUrl)}`;
	await storeInlinePhoto(storage, key, dataUrl, MAX_PHOTO_BYTES);
	return key;
}
