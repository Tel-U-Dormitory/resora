import { ChartBar, DownloadSimple, Plus } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { ErrorState } from "@resora/ui/components/error-state";
import { PageHeader } from "@resora/ui/components/page-header";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof PageHeader> = {
	title: "Komponen/PageHeader",
	component: PageHeader,
};

export default meta;
type Story = StoryObj<typeof PageHeader>;

export const Bawaan: Story = {
	render: () => (
		<ThemeMatrix>
			<PageHeader
				title="Formulir penilaian"
				description="Buat dan pantau formulir penilaian SR."
				action={
					<Button variant="primary" leadingIcon={<Plus size={18} />}>
						Buat formulir
					</Button>
				}
				menu={[
					{ label: "Rekap", icon: <ChartBar size={18} />, onSelect: () => {} },
					{
						label: "Unduh CSV",
						icon: <DownloadSimple size={18} />,
						onSelect: () => {},
					},
				]}
			/>
		</ThemeMatrix>
	),
};

export const Galat: Story = {
	render: () => (
		<ThemeMatrix>
			<ErrorState onRetry={() => {}} />
		</ThemeMatrix>
	),
};
