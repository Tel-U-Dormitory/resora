import { Chip } from "@resora/ui/components/chip";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import type { Meta, StoryObj } from "@storybook/react";
import * as React from "react";
import { ThemeMatrix } from "./theme-matrix";

const meta: Meta<typeof SearchFilterBar> = {
	title: "Komponen/SearchFilterBar",
	component: SearchFilterBar,
};

export default meta;
type Story = StoryObj<typeof SearchFilterBar>;

export const SemuaVarian: Story = {
	render: () => {
		const [queryA, setQueryA] = React.useState("");
		const [queryB, setQueryB] = React.useState("");
		const [status, setStatus] = React.useState<"all" | "active" | "inactive">(
			"all",
		);
		const activeCount = status === "all" ? 0 : 1;

		return (
			<ThemeMatrix>
				<div className="flex max-w-md flex-col gap-5">
					<SearchFilterBar
						ariaLabel="Cari kepanitiaan"
						placeholder="Cari nama kepanitiaan…"
						value={queryA}
						onValueChange={setQueryA}
					/>
					<SearchFilterBar
						ariaLabel="Cari akun"
						placeholder="Cari nama, NIM, atau email…"
						value={queryB}
						onValueChange={setQueryB}
						filter={{
							title: "Filter akun",
							description: "Saring daftar berdasarkan status aktif.",
							activeCount,
							onReset: () => setStatus("all"),
							content: (
								<div className="flex flex-wrap gap-2">
									{(
										[
											{ value: "all", label: "Semua" },
											{ value: "active", label: "Aktif" },
											{ value: "inactive", label: "Nonaktif" },
										] as const
									).map((opt) => (
										<Chip
											key={opt.value}
											selected={status === opt.value}
											onSelectedChange={() => setStatus(opt.value)}
										>
											{opt.label}
										</Chip>
									))}
								</div>
							),
						}}
					/>
				</div>
			</ThemeMatrix>
		);
	},
};
