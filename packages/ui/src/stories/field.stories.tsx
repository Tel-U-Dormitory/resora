import { MagnifyingGlass } from "@phosphor-icons/react";
import { TextAreaField, TextField } from "@resora/ui/components/field";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof TextField> = {
	title: "Komponen/Field",
	component: TextField,
};

export default meta;
type Story = StoryObj<typeof TextField>;

export const SemuaKeadaan: Story = {
	render: () => (
		<ThemeMatrix>
			<div className="grid max-w-xl gap-4">
				<TextField
					id="field-default"
					label="Nama kegiatan"
					placeholder="Contoh: Rapat koordinasi asrama"
					helper="Gunakan judul singkat dan jelas."
					leadingIcon={<MagnifyingGlass size={18} />}
					required
				/>
				<TextField
					id="field-error"
					label="NIM"
					defaultValue="1202"
					error="NIM belum lengkap. Isi 10 digit sesuai kartu mahasiswa."
				/>
				<TextField
					id="field-readonly"
					label="Gedung"
					defaultValue="Gedung 5"
					readOnly
				/>
				<TextField
					id="field-disabled"
					label="Periode"
					defaultValue="2026/2027"
					disabled
				/>
				<TextAreaField
					id="field-notes"
					label="Catatan izin"
					placeholder="Tuliskan alasan singkat"
					counter="0/200"
				/>
			</div>
		</ThemeMatrix>
	),
};
