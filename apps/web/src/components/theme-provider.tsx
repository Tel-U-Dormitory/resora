"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

const storageKey = "theme";
const migrateLegacyTheme = `try {
	const legacyTheme = localStorage.getItem("resora-workspace-theme");
	if (!localStorage.getItem("${storageKey}") && (legacyTheme === "light" || legacyTheme === "dark")) {
		localStorage.setItem("${storageKey}", legacyTheme);
	}
	localStorage.removeItem("resora-workspace-theme");
} catch {}`;

export function ThemeProvider({ children }: { children: ReactNode }) {
	return (
		<>
			{/* Migrate before the adjacent next-themes initialization script reads storage. */}
			<script>{migrateLegacyTheme}</script>
			<NextThemesProvider
				attribute="class"
				storageKey={storageKey}
				defaultTheme="light"
				disableTransitionOnChange
			>
				{children}
			</NextThemesProvider>
		</>
	);
}
