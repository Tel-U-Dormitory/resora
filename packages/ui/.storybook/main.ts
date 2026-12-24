import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { StorybookConfig } from "@storybook/react-vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

const currentDir = dirname(fileURLToPath(import.meta.url));
const uiSrc = resolve(currentDir, "../src");
const sharedFontsDir = resolve(
	currentDir,
	"../../../apps/web/src/styles/fonts",
);

const config: StorybookConfig = {
	stories: ["../src/**/*.stories.@(ts|tsx)"],
	addons: ["@storybook/addon-a11y"],
	staticDirs: [{ from: sharedFontsDir, to: "/fonts" }],
	framework: {
		name: "@storybook/react-vite",
		options: {},
	},
	viteFinal(viteConfig) {
		return {
			...viteConfig,
			plugins: [...(viteConfig.plugins ?? []), react(), tailwindcss()],
			resolve: {
				...viteConfig.resolve,
				alias: {
					...(viteConfig.resolve?.alias ?? {}),
					"@resora/ui": uiSrc,
				},
			},
		};
	},
};

export default config;
