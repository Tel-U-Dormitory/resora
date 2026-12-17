import { Chip } from "@resora/ui/components/chip";
import type { Meta, StoryObj } from "@storybook/react";
import * as React from "react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Chip> = {
	title: "Komponen/Chip",
	component: Chip,
};

export default meta;
type Story = StoryObj<typeof Chip>;

function ChipGroup() {
	const [selected, setSelected] = React.useState("semua");
	return (
		<div className="flex flex-wrap items-center gap-2">
			<Chip
				selected={selected === "semua"}
				count={12}
				onSelectedChange={() => setSelected("semua")}
			>
				Semua
			</Chip>
			<Chip
				selected={selected === "menunggu"}
				count={3}
				onSelectedChange={() => setSelected("menunggu")}
			>
				Menunggu
			</Chip>
			<Chip
				selected={selected === "selesai"}
				count={9}
				onSelectedChange={() => setSelected("selesai")}
			>
				Selesai
			</Chip>
			<Chip disabled>Nonaktif</Chip>
		</div>
	);
}

export const SemuaVarian: Story = {
	render: () => (
		<ThemeMatrix>
			<ChipGroup />
		</ThemeMatrix>
	),
};
