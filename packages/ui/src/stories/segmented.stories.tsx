import { Segmented } from "@resora/ui/components/segmented";
import type { Meta, StoryObj } from "@storybook/react";
import * as React from "react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Segmented> = {
	title: "Komponen/Segmented",
	component: Segmented,
};

export default meta;
type Story = StoryObj<typeof Segmented>;

function SegmentedDemo() {
	const [value, setValue] = React.useState<"agenda" | "riwayat" | "kelola">(
		"agenda",
	);
	return (
		<Segmented
			ariaLabel="Segmen kegiatan"
			value={value}
			onValueChange={setValue}
			options={[
				{ value: "agenda", label: "Agenda", badge: 4 },
				{ value: "riwayat", label: "Riwayat" },
				{ value: "kelola", label: "Kelola" },
			]}
		/>
	);
}

export const SemuaVarian: Story = {
	render: () => (
		<ThemeMatrix>
			<SegmentedDemo />
		</ThemeMatrix>
	),
};
