import { HalamanKegiatan } from "@/features/events/public";

/** Daftar dan isi berbagi satu layar, jadi daftarnya tidak dimuat ulang saat isi dibuka. */
export default function Layout({ children }: { children: React.ReactNode }) {
	return (
		<>
			<HalamanKegiatan />
			{children}
		</>
	);
}
