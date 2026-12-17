import { Button } from "@resora/ui/components/button";
import {
	Card,
	CardBody,
	CardFooter,
	CardHeader,
} from "@resora/ui/components/card";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Card> = {
	title: "Komponen/Card",
	component: Card,
};

export default meta;
type Story = StoryObj<typeof Card>;

export const SemuaVarian: Story = {
	render: () => (
		<ThemeMatrix>
			<div className="grid gap-4 md:grid-cols-2">
				<Card>
					<CardHeader
						eyebrow="PERLU TINDAKAN"
						title="Penilaian periode berjalan"
						action={
							<Button variant="ghost" size="sm">
								Lihat semua
							</Button>
						}
					/>
					<CardBody>
						<p className="rs-text-callout text-[var(--rs-ink-muted)]">
							3 formulir penilaian menunggu pengisian sebelum batas waktu.
						</p>
					</CardBody>
					<CardFooter>
						<Button variant="primary" size="sm">
							Buka formulir
						</Button>
					</CardFooter>
				</Card>

				<Card interactive>
					<CardHeader eyebrow="RINGKASAN" title="Kehadiran bulan ini" />
					<CardBody>
						<p className="rs-text-title-1 rs-tabular text-[var(--rs-ink)]">
							92%
						</p>
						<p className="rs-text-footnote text-[var(--rs-ink-subtle)]">
							11 dari 12 kegiatan hadir tepat waktu.
						</p>
					</CardBody>
				</Card>
			</div>
		</ThemeMatrix>
	),
};
