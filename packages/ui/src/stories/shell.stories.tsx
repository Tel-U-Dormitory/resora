import {
	Bell,
	CalendarDots,
	ChartBar,
	ClipboardText,
	House,
	Notebook,
	QrCode,
	ShieldWarning,
	SquaresFour,
	UserCircle,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { BottomNav } from "@resora/ui/shell/bottom-nav";
import { Rail } from "@resora/ui/shell/rail";
import { TopBar } from "@resora/ui/shell/top-bar";
import type { Meta, StoryObj } from "@storybook/react";
import * as React from "react";

const meta: Meta = {
	title: "Shell/Navigasi",
};

export default meta;
type Story = StoryObj;

const SR_TABS = [
	{
		id: "beranda",
		label: "Beranda",
		icon: <House size={20} weight="regular" />,
		activeIcon: <House size={20} weight="fill" />,
	},
	{
		id: "kegiatan",
		label: "Kegiatan",
		icon: <CalendarDots size={20} weight="regular" />,
		activeIcon: <CalendarDots size={20} weight="fill" />,
	},
	{
		id: "layanan",
		label: "Layanan",
		icon: <SquaresFour size={20} weight="regular" />,
		activeIcon: <SquaresFour size={20} weight="fill" />,
	},
	{
		id: "saya",
		label: "Pengaturan",
		icon: <UserCircle size={20} weight="regular" />,
		activeIcon: <UserCircle size={20} weight="fill" />,
	},
] as const;

export const BottomNavDanMenuCepat: Story = {
	render: () => {
		const [active, setActive] = React.useState("beranda");
		return (
			<div className="relative min-h-96 bg-[image:var(--rs-band)] p-4">
				<TopBar
					title="Beranda"
					kabar={[
						{
							jenis: "INBOX",
							label: "Inbox",
							testId: "top-inbox",
							icon: <Bell size={20} />,
							jumlah: 2,
						},
					]}
					onKabar={() => undefined}
					accountSlot={<Badge tone="info">SR</Badge>}
				/>
				<Card className="mt-4">
					<CardHeader eyebrow="PRATINJAU SHELL" title="Navigasi HP 4 tab" />
					<CardBody>
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							Tab aktif saat ini: {active}. Ketuk tombol bulat Menu cepat di
							kanan bawah.
						</p>
					</CardBody>
				</Card>
				<BottomNav
					tabs={SR_TABS}
					activeTabId={active}
					onTabSelect={setActive}
					quickActions={[
						{
							id: "scan",
							label: "Scan",
							icon: <QrCode size={22} weight="bold" />,
							onSelect: () => setActive("scan"),
						},
						{
							id: "lapor",
							label: "Lapor pelanggaran",
							icon: <ShieldWarning size={22} weight="regular" />,
							onSelect: () => setActive("lapor"),
						},
						{
							id: "ba",
							label: "Tulis berita acara",
							icon: <Notebook size={22} weight="regular" />,
							onSelect: () => setActive("ba"),
						},
					]}
					onManageQuickMenu={() => undefined}
				/>
			</div>
		);
	},
};

export const RailDanTopBarDesktop: Story = {
	render: () => {
		const [active, setActive] = React.useState("beranda");
		return (
			<div className="relative min-h-96 bg-[image:var(--rs-band)] pl-32">
				<Rail
					logo={
						<span className="rs-text-title inline-flex size-10 items-center justify-center rounded-rs-md bg-[var(--rs-brand)] text-[var(--rs-on-brand)]">
							R
						</span>
					}
					activeId={active}
					onSelect={setActive}
					items={[
						{
							id: "beranda",
							label: "Beranda",
							icon: <House size={22} />,
							activeIcon: <House size={22} weight="fill" />,
						},
						{
							id: "kegiatan",
							label: "Kegiatan",
							icon: <CalendarDots size={22} />,
							activeIcon: <CalendarDots size={22} weight="fill" />,
						},
						{
							id: "penilaian",
							label: "Penilaian",
							icon: <ChartBar size={22} />,
							activeIcon: <ChartBar size={22} weight="fill" />,
							children: [
								{
									id: "penilaian-saya",
									label: "Penilaian saya",
									icon: <ChartBar size={18} />,
								},
								{
									id: "formulir",
									label: "Formulir",
									icon: <ClipboardText size={18} />,
								},
							],
						},
					]}
					bottomItem={{
						id: "saya",
						label: "Pengaturan",
						icon: <UserCircle size={22} />,
						activeIcon: <UserCircle size={22} weight="fill" />,
					}}
				/>
				<TopBar
					title="Penilaian"
					breadcrumbs={[
						{ label: "Beranda", onClick: () => setActive("beranda") },
						{ label: "Penilaian" },
					]}
					contextSlot={<Badge tone="info">Periode 2026/2027</Badge>}
					kabar={[
						{
							jenis: "INBOX",
							label: "Inbox",
							testId: "top-inbox",
							icon: <Bell size={20} />,
							jumlah: 1,
						},
					]}
					onKabar={() => undefined}
					accountSlot={
						<Button variant="secondary" size="sm">
							Akun saya
						</Button>
					}
				/>
			</div>
		);
	},
};
