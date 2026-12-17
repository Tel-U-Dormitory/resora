import {
	Browsers,
	Buildings,
	CalendarDots,
	ChartBar,
	ChatCircleDots,
	ClipboardText,
	GearSix,
	House,
	IdentificationCard,
	Megaphone,
	Notebook,
	QrCode,
	ShieldWarning,
	SquaresFour,
	UserCircle,
	UsersThree,
} from "@phosphor-icons/react";
import type { NavIconKey } from "@/lib/rbac";

export function NavIcon({
	name,
	size = 20,
	active = false,
}: {
	name: NavIconKey;
	size?: number;
	active?: boolean;
}) {
	const weight = active ? "fill" : "regular";
	switch (name) {
		case "house":
			return <House size={size} weight={weight} />;
		case "calendar":
			return <CalendarDots size={size} weight={weight} />;
		case "scan":
			return <QrCode size={size} weight={weight} />;
		case "services":
			return <SquaresFour size={size} weight={weight} />;
		case "user":
			return <UserCircle size={size} weight={weight} />;
		case "announcement":
			return <Megaphone size={size} weight={weight} />;
		case "assessment":
			return <ChartBar size={size} weight={weight} />;
		case "form":
			return <ClipboardText size={size} weight={weight} />;
		case "violation":
			return <ShieldWarning size={size} weight={weight} />;
		case "dailyLog":
			return <Notebook size={size} weight={weight} />;
		case "aspiration":
			return <ChatCircleDots size={size} weight={weight} />;
		case "dt":
			return <UsersThree size={size} weight={weight} />;
		case "cms":
			return <Browsers size={size} weight={weight} />;
		case "admin":
			return <IdentificationCard size={size} weight={weight} />;
		case "settings":
			return <GearSix size={size} weight={weight} />;
		case "dorm":
			return <Buildings size={size} weight={weight} />;
	}
}
