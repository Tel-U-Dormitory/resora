import type { Preview } from "@storybook/react";
import * as React from "react";
import "../src/styles/globals.css";

const preview: Preview = {
	globalTypes: {
		themeMode: {
			name: "Tema",
			description: "Mode tema RESORA",
			defaultValue: "light",
			toolbar: {
				icon: "mirror",
				items: [
					{ value: "light", title: "Terang" },
					{ value: "dark", title: "Gelap" },
					{ value: "lite-light", title: "Mode ringan (Terang)" },
					{ value: "lite-dark", title: "Mode ringan (Gelap)" },
				],
				dynamicTitle: true,
			},
		},
	},
	decorators: [
		(Story, context) => {
			const mode = String(context.globals.themeMode ?? "light");
			const isDark = mode === "dark" || mode === "lite-dark";
			const isLite = mode === "lite-light" || mode === "lite-dark";

			React.useEffect(() => {
				const root = document.documentElement;
				root.classList.toggle("dark", isDark);
				root.dataset.theme = isDark ? "dark" : "light";
				root.classList.toggle("lite", isLite);
				root.dataset.lite = isLite ? "true" : "false";
			}, [isDark, isLite]);

			return (
				<div
					data-theme={isDark ? "dark" : "light"}
					data-lite={isLite ? "true" : "false"}
					className="min-h-screen bg-[var(--rs-page)] p-6 text-[var(--rs-ink)]"
				>
					<Story />
				</div>
			);
		},
	],
	parameters: {
		a11y: {
			test: "error",
		},
		controls: {
			matchers: {
				color: /(background|color)$/i,
				date: /Date$/i,
			},
		},
	},
};

export default preview;
