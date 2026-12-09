"use client";

import { Toaster } from "@resora/ui/components/sonner";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

import { queryClient } from "@/utils/trpc";

import { ThemeProvider } from "./theme-provider";

// Same breakpoint as the mobile shell (bottom nav, top app bar) in native.css.
const MOBILE_QUERY = "(max-width: 1199px)";
function subscribeMobile(onChange: () => void) {
	const media = window.matchMedia(MOBILE_QUERY);
	media.addEventListener("change", onChange);
	return () => media.removeEventListener("change", onChange);
}
function useMobileShell() {
	return useSyncExternalStore(
		subscribeMobile,
		() => window.matchMedia(MOBILE_QUERY).matches,
		() => false,
	);
}

export default function Providers({ children }: { children: React.ReactNode }) {
	const pathname = usePathname();
	const mobile = useMobileShell();
	const workspace =
		/^\/(dashboard|broadcasts|profile|attendance|scan|events|committees|admin|pelanggaran|violations|penilaian|dt|cms|aspirasi|berita-acara|kebersihan-kamar)(\/|$)/.test(
			pathname,
		);
	return (
		<ThemeProvider
			key={workspace ? "workspace" : "public"}
			attribute="class"
			defaultTheme="light"
			storageKey={workspace ? "resora-workspace-theme" : "theme"}
			enableSystem={!workspace}
			disableTransitionOnChange
		>
			<QueryClientProvider client={queryClient}>
				{children}
				<ReactQueryDevtools />
			</QueryClientProvider>
			<Toaster
				richColors
				// Mobile shell: top of the screen, clear of the bottom nav and the
				// thumb zone. Desktop: bottom-right corner.
				position={mobile ? "top-center" : "bottom-right"}
				mobileOffset={{ top: "calc(env(safe-area-inset-top, 0px) + 8px)" }}
			/>
		</ThemeProvider>
	);
}
