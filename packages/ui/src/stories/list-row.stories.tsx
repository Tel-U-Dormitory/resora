import { CalendarDots, ClipboardText } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { ListRow } from "@resora/ui/components/list-row";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof ListRow> = {
	title: "Komponen/ListRow",
	component: ListRow,
};

export default meta;
type Story = StoryObj<typeof ListRow>;

export const SemuaVarian: Story = {
	render: () => (
		<ThemeMatrix>
			<Card padding="none" className="max-w-xl p-2">
				<ListRow
					leading={<CalendarDots size={20} />}
					title="Rapat koordinasi bulanan"
					meta="Kam, 17 Des · 19.30 WIB · Aula Gedung 5"
					trailing={<Badge tone="success">Hadir</Badge>}
					showChevron
					onPress={() => undefined}
				/>
				<ListRow
					leading={<ClipboardText size={20} />}
					title="Formulir penilaian triwulan 2"
					meta="3 dari 8 Senior Resident dinilai"
					trailing={
						<Button variant="secondary" size="sm">
							Buka
						</Button>
					}
				/>
			</Card>
		</ThemeMatrix>
	),
};
