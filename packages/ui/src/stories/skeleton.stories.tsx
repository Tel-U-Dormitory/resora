import { Card } from "@resora/ui/components/card";
import { Skeleton, SkeletonRow } from "@resora/ui/components/skeleton";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Skeleton> = {
	title: "Komponen/Skeleton",
	component: Skeleton,
};

export default meta;
type Story = StoryObj<typeof Skeleton>;

export const SemuaBentuk: Story = {
	render: () => (
		<ThemeMatrix>
			<div className="flex max-w-xl flex-col gap-4">
				<Card padding="none" className="p-2">
					<SkeletonRow />
					<SkeletonRow />
				</Card>
				<Skeleton shape="card" />
			</div>
		</ThemeMatrix>
	),
};
