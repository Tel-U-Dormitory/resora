import { Button } from "@resora/ui/components/button";
import { Sheet } from "@resora/ui/components/sheet";
import type { Meta, StoryObj } from "@storybook/react";
import * as React from "react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof Sheet> = {
	title: "Komponen/Sheet",
	component: Sheet,
};

export default meta;
type Story = StoryObj<typeof Sheet>;

function SheetDemo() {
	const [side, setSide] = React.useState<"bottom" | "right" | null>(null);
	return (
		<div className="flex flex-wrap gap-3">
			<Button variant="secondary" onClick={() => setSide("bottom")}>
				Buka sheet bawah
			</Button>
			<Button variant="tonal" onClick={() => setSide("right")}>
				Buka sheet samping
			</Button>
			<Sheet
				open={side !== null}
				onOpenChange={(open) => {
					if (!open) setSide(null);
				}}
				side={side ?? "bottom"}
				title="Detail kehadiran"
				description="Catat kehadiran atau tinjau izin pada kegiatan ini."
				footer={
					<>
						<Button variant="secondary" onClick={() => setSide(null)}>
							Batal
						</Button>
						<Button variant="primary" onClick={() => setSide(null)}>
							Simpan
						</Button>
					</>
				}
			>
				<p className="rs-text-callout text-[var(--rs-ink-muted)]">
					Isi panel dapat digulir sementara footer tetap menempel di bawah.
				</p>
			</Sheet>
		</div>
	);
}

export const SemuaVarian: Story = {
	render: () => (
		<ThemeMatrix>
			<SheetDemo />
		</ThemeMatrix>
	),
};
