import type { RegistrationConfiguration } from "@resora/api/modules/activity/activity.contracts";
import { registrationConfigSchema } from "@resora/api/modules/activity/activity.contracts";
import {
	parseWibDateTimeInput,
	toWibDateTimeInput,
} from "@/components/event-feedback";

export const emptyRegistration = {
	enabled: true,
	hasWindow: false,
	opensAt: "",
	closesAt: "",
	limited: false,
	capacity: "",
};

export type RegistrationDraft = typeof emptyRegistration & {
	waitingListEnabled?: boolean;
	confirmationRequired?: boolean;
};
export type RegistrationErrors = Partial<
	Record<"opensAt" | "closesAt" | "capacity" | "confirmationRequired", string>
>;

export function registrationDraft(
	config: RegistrationConfiguration,
): RegistrationDraft {
	return {
		enabled: config.enabled,
		waitingListEnabled: config.waitingListEnabled,
		confirmationRequired: config.confirmationRequired,
		hasWindow: Boolean(config.opensAt && config.closesAt),
		opensAt: config.opensAt ? toWibDateTimeInput(config.opensAt, true) : "",
		closesAt: config.closesAt ? toWibDateTimeInput(config.closesAt, true) : "",
		limited: config.capacity !== null,
		capacity: config.capacity?.toString() ?? "",
	};
}

function serializeTime(value: string, saved: string | null | undefined) {
	if (saved && value === toWibDateTimeInput(saved, true)) return saved;
	const date = parseWibDateTimeInput(value);
	if (!Number.isFinite(date.getTime())) return null;
	const iso = date.toISOString();
	return /^\d{4}-/.test(iso) && toWibDateTimeInput(iso, true) === value
		? iso
		: null;
}

export function parseRegistrationDraft(
	draft: RegistrationDraft,
	saved?: Pick<RegistrationConfiguration, "opensAt" | "closesAt">,
	registrationCount?: number,
) {
	const errors: RegistrationErrors = {};
	const opensAt = draft.hasWindow
		? serializeTime(draft.opensAt, saved?.opensAt)
		: null;
	const closesAt = draft.hasWindow
		? serializeTime(draft.closesAt, saved?.closesAt)
		: null;
	const capacity = draft.limited ? Number(draft.capacity) : null;
	if (capacity === null && draft.confirmationRequired)
		errors.confirmationRequired =
			"Konfirmasi ulang hanya dapat diatur untuk event dengan kuota terbatas.";
	if (draft.hasWindow) {
		if (!opensAt) errors.opensAt = "Isi tanggal dan waktu buka yang valid.";
		if (!closesAt) errors.closesAt = "Isi tanggal dan waktu tutup yang valid.";
		else if (opensAt && new Date(closesAt) <= new Date(opensAt))
			errors.closesAt = "Waktu tutup harus setelah waktu buka.";
	}
	if (
		capacity !== null &&
		(!/^\d+$/.test(draft.capacity) || capacity < 1 || capacity > 2_147_483_647)
	)
		errors.capacity = "Masukkan bilangan bulat antara 1 dan 2.147.483.647.";
	else if (
		capacity !== null &&
		registrationCount !== undefined &&
		capacity < registrationCount
	)
		errors.capacity = capacityBelowRegistrations;
	if (Object.keys(errors).length) return { errors };
	return {
		config: registrationConfigSchema.parse({
			enabled: draft.enabled,
			...(draft.waitingListEnabled !== undefined && {
				waitingListEnabled: draft.waitingListEnabled,
			}),
			...(draft.confirmationRequired !== undefined && {
				confirmationRequired: draft.confirmationRequired,
			}),
			window: opensAt && closesAt ? { opensAt, closesAt } : null,
			capacity,
		}),
		errors,
	};
}

export const capacityBelowRegistrations =
	"Kuota tidak boleh lebih kecil dari jumlah pendaftar aktif.";

export function configurationMatchesScope(
	config: Pick<RegistrationConfiguration, "eventId" | "departmentCode">,
	eventId: string,
	departmentCode: string,
) {
	return (
		config.eventId.toLowerCase() === eventId.toLowerCase() &&
		config.departmentCode === departmentCode
	);
}

export function registrationOperator(
	session: {
		userId: string;
		actor: string;
		positionCode: string | null;
		requiresPasswordChange: boolean;
	} | null,
) {
	return session?.actor === "SR" &&
		session.positionCode === "KADEP" &&
		!session.requiresPasswordChange
		? session.userId
		: undefined;
}
