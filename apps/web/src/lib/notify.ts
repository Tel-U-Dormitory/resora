import { RS_DURATION_MS } from "@resora/ui/motion";
import type * as React from "react";
import { type ExternalToast, toast } from "sonner";

export type NotifyOptions = ExternalToast;

/**
 * Resolves toast lifetime: 10 s for standard notifications, 20 s when an action button is present.
 */
export function resolveNotifyDuration(options?: NotifyOptions): number {
	if (options?.duration !== undefined) return options.duration;
	return options?.action
		? RS_DURATION_MS.toastActionAutoDismiss
		: RS_DURATION_MS.toastAutoDismiss;
}

function withDuration(options?: NotifyOptions): NotifyOptions {
	return {
		...options,
		duration: resolveNotifyDuration(options),
	};
}

/**
 * Reusable RESORA notification helper backed by Sonner.
 * Auto-dismisses after 10 s by default, or 20 s when an `action` button is provided.
 */
export const notify = {
	info(message: React.ReactNode, options?: NotifyOptions) {
		return toast.info(message, withDuration(options));
	},
	success(message: React.ReactNode, options?: NotifyOptions) {
		// Kabar berhasil cukup sebentar: di HP letaknya menutupi tombol kembali.
		return toast.success(
			message,
			withDuration(options?.action ? options : { duration: 4000, ...options }),
		);
	},
	warning(message: React.ReactNode, options?: NotifyOptions) {
		return toast.warning(message, withDuration(options));
	},
	error(message: React.ReactNode, options?: NotifyOptions) {
		return toast.error(message, withDuration(options));
	},
	message(message: React.ReactNode, options?: NotifyOptions) {
		return toast(message, withDuration(options));
	},
	loading(message: React.ReactNode, options?: NotifyOptions) {
		return toast.loading(message, options);
	},
	promise: toast.promise,
	dismiss: toast.dismiss,
};
