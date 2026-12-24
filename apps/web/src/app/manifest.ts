import type { MetadataRoute } from "next";

const ikon = [{ src: "/ikon/ikon-192.png", sizes: "192x192" }];

export default function manifest(): MetadataRoute.Manifest {
	return {
		id: "/",
		name: "RESORA, ruang kerja asrama",
		short_name: "RESORA",
		description:
			"Kegiatan, kehadiran, dan penilaian Senior Resident Telkom University.",
		lang: "id",
		dir: "ltr",
		start_url: "/",
		scope: "/",
		display: "standalone",
		orientation: "any",
		background_color: "#fdf1ef",
		theme_color: "#fdf1ef",
		categories: ["education", "productivity"],
		icons: [
			{ src: "/ikon/ikon-192.png", sizes: "192x192", type: "image/png" },
			{ src: "/ikon/ikon-512.png", sizes: "512x512", type: "image/png" },
			{
				src: "/ikon/ikon-maskable-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "maskable",
			},
		],
		shortcuts: [
			{ name: "Scan hadir", url: "/scan", icons: ikon },
			{ name: "Kegiatan", url: "/kegiatan", icons: ikon },
			{ name: "Penilaian", url: "/penilaian", icons: ikon },
		],
	};
}
