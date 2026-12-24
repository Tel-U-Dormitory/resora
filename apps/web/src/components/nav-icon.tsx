import type * as React from "react";
import type { NavIconKey } from "@/lib/rbac";

/** Ikon menu ditambah yang hanya dipakai daftar data. */
export type NamaIkon = NavIconKey | "clock" | "medal" | "pin" | "shield";

const UTAMA = "var(--k-ikon-utama)";
const MUDA = "var(--k-ikon-muda)";
const ORANYE = "var(--k-ikon-oranye)";
const KUNING = "var(--k-ikon-kuning)";
const LUBANG = "var(--k-ikon-lubang)";

const PERISAI =
	"M11.3 2.7a2 2 0 0 1 1.4 0l6.5 2.4a2 2 0 0 1 1.3 1.9v5c0 4.6-3 7.9-7.8 9.6a2 2 0 0 1-1.4 0C6.5 19.9 3.5 16.6 3.5 12V7a2 2 0 0 1 1.3-1.9z";

/** Bentuk dasar 24×24: satu koral, satu warna muda, satu aksen. */
const BENTUK: Record<NamaIkon, React.ReactNode> = {
	house: (
		<>
			<path
				fill={MUDA}
				d="M5 10h14v7.5a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 5 17.5z"
			/>
			<path
				fill={UTAMA}
				d="M10.3 3.4a2.7 2.7 0 0 1 3.4 0l7.3 6c1.3 1.1.5 3.1-1.2 3.1H4.2c-1.7 0-2.5-2-1.2-3.1z"
			/>
			<path fill={ORANYE} d="M9.5 21v-3.5a2.5 2.5 0 0 1 5 0V21z" />
		</>
	),
	calendar: (
		<>
			<rect x="3" y="4" width="18" height="17" rx="4.5" fill={MUDA} />
			<path
				fill={UTAMA}
				d="M3 10V8.5A4.5 4.5 0 0 1 7.5 4h9A4.5 4.5 0 0 1 21 8.5V10z"
			/>
			<rect x="6.5" y="2" width="2.4" height="4.5" rx="1.2" fill={UTAMA} />
			<rect x="15.1" y="2" width="2.4" height="4.5" rx="1.2" fill={UTAMA} />
			<rect x="6.5" y="13" width="4" height="4" rx="1.3" fill={LUBANG} />
			<rect x="13.5" y="13" width="4" height="4" rx="1.3" fill={ORANYE} />
		</>
	),
	scan: (
		<>
			<g fill="none" stroke={UTAMA} strokeWidth="2.2">
				<rect x="3.6" y="3.6" width="6.3" height="6.3" rx="2" />
				<rect x="14.1" y="3.6" width="6.3" height="6.3" rx="2" />
				<rect x="3.6" y="14.1" width="6.3" height="6.3" rx="2" />
			</g>
			<rect x="13" y="13" width="4" height="4" rx="1.3" fill={MUDA} />
			<rect x="17.5" y="17.5" width="4" height="4" rx="1.3" fill={ORANYE} />
		</>
	),
	services: (
		<>
			<rect x="3" y="3" width="8" height="8" rx="2.7" fill={UTAMA} />
			<rect x="13" y="3" width="8" height="8" rx="2.7" fill={MUDA} />
			<rect x="3" y="13" width="8" height="8" rx="2.7" fill={MUDA} />
			<rect x="13" y="13" width="8" height="8" rx="2.7" fill={ORANYE} />
		</>
	),
	user: (
		<>
			<circle cx="12" cy="12" r="10" fill={MUDA} />
			<circle cx="12" cy="9.3" r="3.7" fill={UTAMA} />
			<path
				fill={UTAMA}
				d="M5.2 19.3a7.2 7.2 0 0 1 13.6 0A9.96 9.96 0 0 1 12 22a9.96 9.96 0 0 1-6.8-2.7z"
			/>
		</>
	),
	announcement: (
		<>
			<path
				fill={MUDA}
				d="M6.5 13.5h5l1 5.7a1.6 1.6 0 0 1-1.6 1.9H9.3a1.6 1.6 0 0 1-1.6-1.3z"
			/>
			<path
				fill={UTAMA}
				d="M18.5 4.2v13.6c0 1.1-1.2 1.7-2.1 1.1L10.8 15H6.5a4 4 0 0 1 0-8h4.3l5.6-3.9c.9-.6 2.1 0 2.1 1.1z"
			/>
			<rect x="20" y="8.3" width="2.4" height="5.4" rx="1.2" fill={ORANYE} />
		</>
	),
	inbox: (
		<>
			<rect x="2.5" y="5" width="19" height="15" rx="4.5" fill={MUDA} />
			<path
				fill={UTAMA}
				d="M2.5 9.3A4.3 4.3 0 0 1 6.8 5h10.4a4.3 4.3 0 0 1 4.3 4.3l-7.6 4.9a3.5 3.5 0 0 1-3.8 0z"
			/>
			<circle cx="12" cy="14.3" r="2.5" fill={KUNING} />
		</>
	),
	room: (
		<>
			<path
				fill={UTAMA}
				stroke={UTAMA}
				strokeWidth="1.6"
				strokeLinejoin="round"
				d="M10 5c.9 5.2 2.8 7.1 8 8-5.2.9-7.1 2.8-8 8-.9-5.2-2.8-7.1-8-8 5.2-.9 7.1-2.8 8-8z"
			/>
			<path
				fill={KUNING}
				stroke={KUNING}
				strokeWidth="1"
				strokeLinejoin="round"
				d="M18.5 2.2c.4 2.2 1.1 2.9 3.3 3.3-2.2.4-2.9 1.1-3.3 3.3-.4-2.2-1.1-2.9-3.3-3.3 2.2-.4 2.9-1.1 3.3-3.3z"
			/>
			<circle cx="18.7" cy="19" r="2" fill={MUDA} />
		</>
	),
	guest: (
		<>
			<circle cx="9.5" cy="8" r="4.2" fill={UTAMA} />
			<path
				fill={UTAMA}
				d="M2 19.2a7.5 7.5 0 0 1 15 0 1.8 1.8 0 0 1-1.8 1.8H3.8A1.8 1.8 0 0 1 2 19.2z"
			/>
			<path
				fill="none"
				stroke={ORANYE}
				strokeWidth="2.6"
				strokeLinecap="round"
				d="M18.7 5v6M15.7 8h6"
			/>
		</>
	),
	assessment: (
		<>
			<rect x="3" y="12" width="5" height="9" rx="2" fill={MUDA} />
			<rect x="9.5" y="8" width="5" height="13" rx="2" fill={UTAMA} />
			<rect x="16" y="3" width="5" height="18" rx="2" fill={ORANYE} />
		</>
	),
	form: (
		<>
			<rect x="4" y="3.5" width="16" height="18" rx="4.3" fill={MUDA} />
			<rect x="7.8" y="2" width="8.4" height="5" rx="2.3" fill={UTAMA} />
			<rect x="7.8" y="10.5" width="8.4" height="2.4" rx="1.2" fill={UTAMA} />
			<rect x="7.8" y="15" width="5.4" height="2.4" rx="1.2" fill={ORANYE} />
		</>
	),
	violation: (
		<>
			<path fill={UTAMA} d={PERISAI} />
			<rect x="10.8" y="6.8" width="2.4" height="6.6" rx="1.2" fill={LUBANG} />
			<circle cx="12" cy="16.3" r="1.5" fill={KUNING} />
		</>
	),
	dailyLog: (
		<>
			<path
				fill={UTAMA}
				d="M9 3h6.7A4.3 4.3 0 0 1 20 7.3v9.4a4.3 4.3 0 0 1-4.3 4.3H9z"
			/>
			<path
				fill={MUDA}
				d="M4 7.3A4.3 4.3 0 0 1 8.3 3v18A4.3 4.3 0 0 1 4 16.7z"
			/>
			<rect x="11" y="7.5" width="6" height="2.3" rx="1.15" fill={LUBANG} />
			<rect x="11" y="11.8" width="4" height="2.3" rx="1.15" fill={KUNING} />
		</>
	),
	aspiration: (
		<>
			<path
				fill={UTAMA}
				d="M12 3c5.3 0 9.5 3.6 9.5 8.2s-4.2 8.2-9.5 8.2c-1 0-2-.1-2.9-.4L5 21.2c-.7.4-1.5-.2-1.4-1l.5-3.5a7.6 7.6 0 0 1-1.6-5.5C2.5 6.6 6.7 3 12 3z"
			/>
			<circle cx="7.9" cy="11.2" r="1.5" fill={LUBANG} />
			<circle cx="12" cy="11.2" r="1.5" fill={LUBANG} />
			<circle cx="16.1" cy="11.2" r="1.5" fill={KUNING} />
		</>
	),
	dt: (
		<>
			<circle cx="5.5" cy="9.5" r="2.5" fill={MUDA} />
			<path fill={MUDA} d="M1.5 18a4 4 0 0 1 8 0v1h-7a1 1 0 0 1-1-1z" />
			<circle cx="18.5" cy="9.5" r="2.5" fill={KUNING} />
			<path fill={KUNING} d="M14.5 18a4 4 0 0 1 8 0 1 1 0 0 1-1 1h-7z" />
			<circle cx="12" cy="7" r="3.7" fill={UTAMA} />
			<path
				fill={UTAMA}
				d="M6 18.5a6 6 0 0 1 12 0 2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"
			/>
		</>
	),
	cms: (
		<>
			<rect x="2.5" y="4" width="19" height="16.5" rx="4.5" fill={MUDA} />
			<path
				fill={UTAMA}
				d="M2.5 9.5v-1A4.5 4.5 0 0 1 7 4h10a4.5 4.5 0 0 1 4.5 4.5v1z"
			/>
			<circle cx="6.5" cy="6.8" r="1.1" fill={LUBANG} />
			<circle cx="9.8" cy="6.8" r="1.1" fill={LUBANG} />
			<rect x="5.5" y="12" width="6" height="5.5" rx="1.6" fill={ORANYE} />
			<rect x="13.5" y="12" width="5" height="2.1" rx="1.05" fill={UTAMA} />
			<rect x="13.5" y="15.4" width="3.2" height="2.1" rx="1.05" fill={UTAMA} />
		</>
	),
	admin: (
		<>
			<rect x="2" y="4.5" width="20" height="15" rx="4.5" fill={UTAMA} />
			<circle cx="8" cy="10" r="2.2" fill={LUBANG} />
			<path fill={LUBANG} d="M4.7 16a3.3 3.3 0 0 1 6.6 0z" />
			<rect x="13.5" y="9" width="5.5" height="2" rx="1" fill={LUBANG} />
			<rect x="13.5" y="13" width="4" height="2" rx="1" fill={KUNING} />
		</>
	),
	settings: (
		<>
			<path
				stroke={UTAMA}
				strokeWidth="4"
				strokeLinecap="round"
				d="M12 4v16M4 12h16M6.35 6.35l11.3 11.3M17.65 6.35l-11.3 11.3"
			/>
			<circle cx="12" cy="12" r="7" fill={UTAMA} />
			<circle cx="12" cy="12" r="3.2" fill={KUNING} />
		</>
	),
	dorm: (
		<>
			<path fill={KUNING} d="M12 9h6a3 3 0 0 1 3 3v9h-9z" />
			<path
				fill={UTAMA}
				d="M3 6.5A3.5 3.5 0 0 1 6.5 3H11a3.5 3.5 0 0 1 3.5 3.5V21H3z"
			/>
			<g fill={LUBANG}>
				<rect x="5.7" y="6.5" width="2.4" height="2.4" rx=".7" />
				<rect x="9.5" y="6.5" width="2.4" height="2.4" rx=".7" />
				<rect x="5.7" y="10.7" width="2.4" height="2.4" rx=".7" />
				<rect x="9.5" y="10.7" width="2.4" height="2.4" rx=".7" />
				<path d="M7 21v-3.2a1.75 1.75 0 0 1 3.5 0V21z" />
				<rect x="16.6" y="12.5" width="2.2" height="2.2" rx=".7" />
				<rect x="16.6" y="16.3" width="2.2" height="2.2" rx=".7" />
			</g>
		</>
	),
	clock: (
		<>
			<circle cx="12" cy="12" r="9.5" fill={UTAMA} />
			<path
				fill="none"
				stroke={LUBANG}
				strokeWidth="2.3"
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M12 6.8V12l3.3 2.2"
			/>
			<circle cx="12" cy="12" r="1.5" fill={KUNING} />
		</>
	),
	medal: (
		<>
			<path
				fill={MUDA}
				d="M7.5 13h9l1.3 7.6a.9.9 0 0 1-1.3 1L12 19.3l-4.5 2.3a.9.9 0 0 1-1.3-1z"
			/>
			<circle cx="12" cy="9" r="7" fill={UTAMA} />
			<path
				fill={KUNING}
				d="m12 4.9 1.25 2.55 2.8.4-2.03 1.97.48 2.78L12 11.28 9.5 12.6l.48-2.78-2.03-1.97 2.8-.4z"
			/>
		</>
	),
	pin: (
		<>
			<path
				fill={UTAMA}
				d="M12 2a7.8 7.8 0 0 1 7.8 7.8c0 5-4.7 9.9-6.5 11.6a1.9 1.9 0 0 1-2.6 0C8.9 19.7 4.2 14.8 4.2 9.8A7.8 7.8 0 0 1 12 2z"
			/>
			<circle cx="12" cy="9.8" r="3.1" fill={KUNING} />
		</>
	),
	shield: (
		<>
			<path fill={UTAMA} d={PERISAI} />
			<path
				fill="none"
				stroke={LUBANG}
				strokeWidth="2.4"
				strokeLinecap="round"
				strokeLinejoin="round"
				d="m8.3 12.2 2.6 2.6 4.9-5.3"
			/>
		</>
	),
};

/** Ikon khas RESORA. `terang` untuk ikon di atas latar berwarna. */
export function NavIcon({
	name,
	size = 20,
	terang = false,
}: {
	name: NamaIkon;
	size?: number;
	terang?: boolean;
}) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			width={size}
			height={size}
			fill="none"
			className={terang ? "k-ikon k-ikon-terang" : "k-ikon"}
		>
			{BENTUK[name]}
		</svg>
	);
}
