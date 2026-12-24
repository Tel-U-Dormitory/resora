import { CircularGauge, ProgressBar } from "@resora/ui/components/gauge";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta = {
	title: "Components/Gauge",
};

export default meta;

export const AllModes: StoryObj = {
	render: () => (
		<ThemeMatrix>
			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-center gap-6">
					<CircularGauge value={0} ariaLabel="Belum dimulai" />
					<CircularGauge value={50} ariaLabel="Setengah selesai" />
					<CircularGauge value={100} ariaLabel="Selesai penuh" />
				</div>
				<div className="flex max-w-sm flex-col gap-3">
					<ProgressBar value={25} ariaLabel="Progres rendah" />
					<ProgressBar value={68} ariaLabel="Progres sedang" />
					<ProgressBar value={100} ariaLabel="Progres selesai" />
				</div>
			</div>
		</ThemeMatrix>
	),
};
