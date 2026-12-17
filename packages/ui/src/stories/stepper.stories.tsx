import { Stepper } from "@resora/ui/components/stepper";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Stepper> = {
	title: "Komponen/Stepper",
	component: Stepper,
};

export default meta;
type Story = StoryObj<typeof Stepper>;

const STEPS = [
	{ id: "1", label: "Setup periode", status: "done" as const },
	{ id: "2", label: "Jadwal dan bobot", status: "active" as const },
	{ id: "3", label: "Finalisasi", status: "idle" as const },
];

export const HorizontalDanVertikal: Story = {
	render: () => (
		<ThemeMatrix>
			<div className="flex flex-col gap-6">
				<Stepper steps={STEPS} orientation="horizontal" />
				<Stepper steps={STEPS} orientation="vertical" />
			</div>
		</ThemeMatrix>
	),
};
