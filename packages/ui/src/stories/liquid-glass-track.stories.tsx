import { Monitor, Moon, Sun } from "@phosphor-icons/react";
import { Segmented } from "@resora/ui/components/segmented";
import type { Meta, StoryObj } from "@storybook/react";
import * as React from "react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta = {
	title: "Components/LiquidGlassTabs",
};

export default meta;

function DemoTabs() {
	const [themeTab, setThemeTab] = React.useState<"light" | "dark" | "system">(
		"light",
	);
	return (
		<div className="flex flex-col gap-4">
			<Segmented
				ariaLabel="Tema penuh"
				fullWidth
				value={themeTab}
				onValueChange={setThemeTab}
				options={[
					{ value: "light", label: "Terang", icon: <Sun size={15} weight="bold" /> },
					{ value: "dark", label: "Gelap", icon: <Moon size={15} weight="bold" /> },
					{
						value: "system",
						label: "Sistem",
						icon: <Monitor size={15} weight="bold" />,
					},
				]}
			/>
			<Segmented
				ariaLabel="Tema ikon kompak"
				size="icon"
				value={themeTab}
				onValueChange={setThemeTab}
				options={[
					{
						value: "light",
						label: "Tema terang",
						icon: <Sun size={16} weight="bold" />,
					},
					{
						value: "dark",
						label: "Tema gelap",
						icon: <Moon size={16} weight="bold" />,
					},
					{
						value: "system",
						label: "Tema sistem",
						icon: <Monitor size={16} weight="bold" />,
					},
				]}
			/>
		</div>
	);
}

export const AllModes: StoryObj = {
	render: () => (
		<ThemeMatrix>
			<DemoTabs />
		</ThemeMatrix>
	),
};
