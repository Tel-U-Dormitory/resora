import type * as React from "react";

const MODES = [
	{ id: "light", label: "Terang", dark: false, lite: false },
	{ id: "dark", label: "Gelap", dark: true, lite: false },
	{ id: "lite", label: "Mode ringan", dark: false, lite: true },
] as const;

export function ThemeMatrix({ children }: { children: React.ReactNode }) {
	return (
		<div className="flex flex-col gap-6">
			{MODES.map((mode) => (
				<section
					key={mode.id}
					aria-label={mode.label}
					data-theme={mode.dark ? "dark" : "light"}
					data-lite={mode.lite ? "true" : "false"}
					className="rounded-rs-xl border border-[var(--rs-line)] bg-[var(--rs-page)] p-5 text-[var(--rs-ink)]"
				>
					<p className="rs-text-eyebrow mb-3 text-[var(--rs-ink-subtle)]">
						{mode.label}
					</p>
					<div>{children}</div>
				</section>
			))}
		</div>
	);
}
