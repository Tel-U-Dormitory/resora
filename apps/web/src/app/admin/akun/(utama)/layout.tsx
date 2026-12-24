import { HalamanAkun } from "@/features/accounts/public";

/** Daftar dan isi berbagi satu layar, jadi daftarnya tidak dimuat ulang saat isi dibuka. */
export default function Layout({ children }: { children: React.ReactNode }) {
	return (
		<>
			<HalamanAkun />
			{children}
		</>
	);
}
