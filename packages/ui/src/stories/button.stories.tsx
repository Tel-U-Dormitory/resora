import { ArrowRight, Plus, QrCode } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Button> = {
	title: "Komponen/Button",
	component: Button,
};

export default meta;
type Story = StoryObj<typeof Button>;

export const SemuaVarian: Story = {
	render: () => (
		<ThemeMatrix>
			<div className="flex flex-wrap items-center gap-3">
				<Button variant="primary" trailingIcon={<ArrowRight size={18} />}>
					Simpan
				</Button>
				<Button variant="secondary">Batal</Button>
				<Button variant="tonal" leadingIcon={<Plus size={18} />}>
					Tambah kegiatan
				</Button>
				<Button variant="ghost">Lewati</Button>
				<Button variant="danger">Hapus</Button>
				<Button variant="icon" aria-label="Pindai QR">
					<QrCode size={20} />
				</Button>
			</div>
			<div className="mt-4 flex flex-wrap items-center gap-3">
				<Button size="sm">Kecil</Button>
				<Button size="md">Sedang</Button>
				<Button size="lg">Besar</Button>
				<Button loading loadingLabel="Menyimpan…">
					Simpan
				</Button>
				<Button success successLabel="Tersimpan">
					Simpan
				</Button>
				<Button disabled>Nonaktif</Button>
			</div>
		</ThemeMatrix>
	),
};
