import { Warning } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Dialog } from "@resora/ui/components/dialog";
import type { Meta, StoryObj } from "@storybook/react";
import * as React from "react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Dialog> = {
	title: "Komponen/Dialog",
	component: Dialog,
};

export default meta;
type Story = StoryObj<typeof Dialog>;

function DialogDemo() {
	const [open, setOpen] = React.useState(false);
	return (
		<>
			<Button variant="danger" onClick={() => setOpen(true)}>
				Finalisasi periode
			</Button>
			<Dialog
				open={open}
				onOpenChange={setOpen}
				icon={<Warning size={24} weight="fill" />}
				title="Finalisasi periode sekarang?"
				description="Setelah difinalisasi, seluruh nilai dapat dilihat oleh Senior Resident dan perubahan membutuhkan alasan revisi."
				confirmLabel="Finalisasi"
				confirmTone="danger"
				onConfirm={() => setOpen(false)}
			/>
		</>
	);
}

export const Konfirmasi: Story = {
	render: () => (
		<ThemeMatrix>
			<DialogDemo />
		</ThemeMatrix>
	),
};
