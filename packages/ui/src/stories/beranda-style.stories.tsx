import { DownloadSimple, Plus } from "@phosphor-icons/react";
import { ArtTile } from "@resora/ui/components/art-tile";
import { Button } from "@resora/ui/components/button";
import { CircularGauge } from "@resora/ui/components/gauge";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { SectionCard } from "@resora/ui/components/section-card";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof HeroPanel> = {
	title: "Komponen/Gaya Beranda",
	component: HeroPanel,
};

export default meta;
type Story = StoryObj<typeof HeroPanel>;

export const HeroDanKartu: Story = {
	render: () => (
		<ThemeMatrix>
			<div className="@container">
				<div className="grid @min-[900px]:grid-cols-6 grid-cols-1 gap-4">
					<HeroPanel
						className="@min-[900px]:col-span-4"
						title="Penilaian saya"
						note="Nilai rekan setelah kegiatan dan pantau rekap kinerjamu."
						art="/assets/tile-tugas.svg"
						menu={[
							{
								label: "Unduh CSV",
								icon: <DownloadSimple size={18} />,
								onSelect: () => {},
							},
						]}
						actions={
							<Button variant="secondary" leadingIcon={<Plus size={18} />}>
								Buat formulir
							</Button>
						}
					/>
					<SectionCard
						className="@min-[900px]:col-span-2"
						title="Progres penilaian"
						tone="peach"
					>
						<div className="flex items-center justify-between">
							<span className="rs-text-stat">21 / 24</span>
							<CircularGauge value={88} ariaLabel="Progres" />
						</div>
					</SectionCard>
				</div>
			</div>
		</ThemeMatrix>
	),
};

export const Ubin: Story = {
	render: () => (
		<ThemeMatrix>
			<div className="grid grid-cols-2 gap-3">
				<ArtTile title="Rekap" status="107.10" art="/assets/tile-rekap.svg" />
				<ArtTile
					title="Jadwal"
					status="5 instrumen"
					art="/assets/tile-jadwal.svg"
					tone="peach"
				/>
				<ArtTile
					className="col-span-2"
					layout="row"
					title="Formulir"
					status="2 terbuka"
					art="/assets/tile-formulir.svg"
					tone="amber"
				/>
			</div>
		</ThemeMatrix>
	),
};
