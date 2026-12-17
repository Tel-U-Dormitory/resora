import { ToastPill } from "@resora/ui/components/toast";
import type { Meta, StoryObj } from "@storybook/react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof ToastPill> = {
	title: "Komponen/Toast",
	component: ToastPill,
};

export default meta;
type Story = StoryObj<typeof ToastPill>;

export const SemuaStatus: Story = {
	render: () => (
		<ThemeMatrix>
			<div className="flex flex-col items-start gap-3">
				<ToastPill
					tone="success"
					message="Kehadiran tercatat tepat waktu."
					actionLabel="Lihat"
					onAction={() => undefined}
				/>
				<ToastPill
					tone="warning"
					message="Lokasi belum cukup akurat. Coba segarkan GPS."
				/>
				<ToastPill
					tone="danger"
					message="Koneksi belum tersambung. Periksa jaringan lalu coba lagi."
				/>
				<ToastPill tone="info" message="Draf disimpan di perangkat ini." />
			</div>
		</ThemeMatrix>
	),
};
