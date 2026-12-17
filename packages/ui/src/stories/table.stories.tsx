import { Badge } from "@resora/ui/components/badge";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@resora/ui/components/table";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Table> = {
	title: "Komponen/Table",
	component: Table,
};

export default meta;
type Story = StoryObj<typeof Table>;

export const RekapKehadiran: Story = {
	render: () => (
		<ThemeMatrix>
			<Table
				caption="Rekap kehadiran kegiatan"
				toolbar={
					<span className="rs-text-subhead text-[var(--rs-ink)]">
						Rekap kehadiran · 3 peserta
					</span>
				}
				footer={<span>Menampilkan 1–3 dari 3 peserta</span>}
			>
				<TableHeader>
					<TableRow>
						<TableHead sortDirection="asc" onSort={() => undefined}>
							Nama
						</TableHead>
						<TableHead>Departemen</TableHead>
						<TableHead>Status</TableHead>
						<TableHead className="text-right">Poin</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					<TableRow>
						<TableCell>Alya Putri</TableCell>
						<TableCell>HCO</TableCell>
						<TableCell>
							<Badge tone="success">Hadir</Badge>
						</TableCell>
						<TableCell numeric>10</TableCell>
					</TableRow>
					<TableRow>
						<TableCell>Bima Pratama</TableCell>
						<TableCell>ADAPTIF</TableCell>
						<TableCell>
							<Badge tone="warning">Menunggu</Badge>
						</TableCell>
						<TableCell numeric>0</TableCell>
					</TableRow>
					<TableRow>
						<TableCell>Citra Lestari</TableCell>
						<TableCell>MEDIA</TableCell>
						<TableCell>
							<Badge tone="danger">Absen</Badge>
						</TableCell>
						<TableCell numeric>0</TableCell>
					</TableRow>
				</TableBody>
			</Table>
		</ThemeMatrix>
	),
};
