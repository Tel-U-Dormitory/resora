import { HalamanKabar } from "@/features/broadcast/public";

/** Daftar dan isi berbagi satu layar, jadi daftarnya tidak dimuat ulang saat isi dibuka. */
export default function Layout({ children }: { children: React.ReactNode }) {
	return (
		<>
			<HalamanKabar jenis="SISTEM" />
			{children}
		</>
	);
}
