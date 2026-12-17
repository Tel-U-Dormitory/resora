import { Archive } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Badge> = {
	title: "Komponen/Badge",
	component: Badge,
};

export default meta;
type Story = StoryObj<typeof Badge>;

export const SemuaStatus: Story = {
	render: () => (
		<ThemeMatrix>
			<div className="flex flex-wrap items-center gap-2.5">
				<Badge tone="success">Hadir</Badge>
				<Badge tone="warning">Menunggu</Badge>
				<Badge tone="info">Ditinjau</Badge>
				<Badge tone="danger">Ditolak</Badge>
				<Badge tone="neutral">Draf</Badge>
				<Badge tone="neutral" icon={<Archive size={12} weight="bold" />}>
					Diarsipkan
				</Badge>
			</div>
		</ThemeMatrix>
	),
};
