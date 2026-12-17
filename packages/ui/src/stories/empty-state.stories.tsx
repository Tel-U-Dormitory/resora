import { CalendarDots } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { EmptyState } from "@resora/ui/components/empty-state";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof EmptyState> = {
	title: "Komponen/EmptyState",
	component: EmptyState,
};

export default meta;
type Story = StoryObj<typeof EmptyState>;

export const Bawaan: Story = {
	render: () => (
		<ThemeMatrix>
			<EmptyState
				illustration={<CalendarDots size={44} weight="duotone" />}
				title="Belum ada kegiatan bulan ini"
				description="Kegiatan yang mengundang kamu akan muncul di sini segera setelah diterbitkan."
				action={<Button variant="primary">Muat ulang</Button>}
			/>
		</ThemeMatrix>
	),
};
