import { MagnifyingGlass } from "@phosphor-icons/react";
import {
	SelectField,
	TextAreaField,
	TextField,
} from "@resora/ui/components/field";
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
				<SelectField
					id="field-select"
					label="Jenis izin"
					options={[
						{ value: "LATE_EXCUSED", label: "Terlambat berizin" },
						{ value: "ABSENT_5K", label: "Tidak hadir (5K)" },
						{ value: "ABSENT_NON_5K", label: "Tidak hadir (Non-5K)" },
					]}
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
