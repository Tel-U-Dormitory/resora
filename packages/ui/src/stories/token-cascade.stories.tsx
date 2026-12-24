import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { Stepper } from "@resora/ui/components/stepper";
import type { Meta, StoryObj } from "@storybook/react";

const meta: Meta = {
	title: "Fondasi/BuktiKaskadeToken",
};

export default meta;
type Story = StoryObj;

/**
 * Demonstrates that changing a single semantic token (--rs-brand)
 * cascades across Button, Chip, Stepper, Badge, and Focus ring simultaneously.
 */
export const UbahSatuTokenBrand: Story = {
	render: () => (
		<div className="grid gap-6 md:grid-cols-2">
			<Card data-testid="brand-default">
				<CardHeader eyebrow="TOKEN BAWAAN" title="Brand bawaan (--rs-brand)" />
				<CardBody>
					<div className="flex flex-wrap items-center gap-3">
						<Button variant="primary" data-testid="btn-default">
							Simpan
						</Button>
						<Chip selected data-testid="chip-default">
							Aktif
						</Chip>
						<Badge tone="info">Ditinjau</Badge>
					</div>
					<Stepper
						steps={[
							{ id: "1", label: "Setup", status: "done" },
							{ id: "2", label: "Aktif", status: "active" },
						]}
					/>
				</CardBody>
			</Card>

			<Card
				data-testid="brand-override"
				data-rs-scope=""
				style={
					{
						"--rs-brand": "var(--rs-raw-mint-700)",
						"--rs-brand-strong": "var(--rs-raw-mint-950)",
						"--rs-brand-ink": "var(--rs-raw-mint-700)",
					} as React.CSSProperties
				}
			>
				<CardHeader
					eyebrow="OVERRIDE SATU TOKEN"
					title="Brand diganti via --rs-brand"
				/>
				<CardBody>
					<div className="flex flex-wrap items-center gap-3">
						<Button variant="primary" data-testid="btn-override">
							Simpan
						</Button>
						<Chip selected data-testid="chip-override">
							Aktif
						</Chip>
						<Badge tone="info">Ditinjau</Badge>
					</div>
					<Stepper
						steps={[
							{ id: "1", label: "Setup", status: "done" },
							{ id: "2", label: "Aktif", status: "active" },
						]}
					/>
				</CardBody>
			</Card>
		</div>
	),
};
