import Tautan from "@/components/tautan";

export default function TidakDitemukan() {
	return (
		<main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3">
			{/* biome-ignore lint/performance/noImgElement: ilustrasi kecil yang sudah dioptimalkan. */}
			<img
				src="/assets/galih-kikuk.webp"
				alt=""
				className="h-28 w-auto self-start object-contain"
			/>
			<h1 className="rs-text-page-title">Nyasar, ya? Halamannya nggak ada</h1>
			<Tautan
				href="/"
				className="rs-text-action inline-flex min-h-11 items-center"
			>
				Kembali ke Beranda
			</Tautan>
		</main>
	);
}
