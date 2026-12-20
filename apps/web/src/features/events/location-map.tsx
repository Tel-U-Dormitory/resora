"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import * as React from "react";

interface LocationMapProps {
	lat: number;
	lng: number;
	radius: number;
	/** Bila ada, peta bisa diklik dan pin bisa digeser. */
	onPick?: (lat: number, lng: number) => void;
}

/** Peta OpenStreetMap: pin geofence + lingkaran radius. Dimuat terpisah (`next/dynamic`, tanpa SSR). */
export default function LocationMap({
	lat,
	lng,
	radius,
	onPick,
}: LocationMapProps) {
	const hostRef = React.useRef<HTMLDivElement>(null);
	const mapRef = React.useRef<L.Map | null>(null);
	const markerRef = React.useRef<L.Marker | null>(null);
	const circleRef = React.useRef<L.Circle | null>(null);
	const pickRef = React.useRef(onPick);
	pickRef.current = onPick;

	const [tileFailed, setTileFailed] = React.useState(false);

	React.useEffect(() => {
		const host = hostRef.current;
		if (!host || mapRef.current) return;
		const brand =
			getComputedStyle(document.documentElement)
				.getPropertyValue("--rs-brand")
				.trim() || "currentColor";
		const map = L.map(host, { center: [lat, lng], zoom: 17 });
		const tiles = L.tileLayer(
			"https://tile.openstreetmap.org/{z}/{x}/{y}.png",
			{
				maxZoom: 19,
				attribution: "© OpenStreetMap",
			},
		).addTo(map);
		tiles.on("tileerror", () => setTileFailed(true));
		tiles.on("tileload", () => setTileFailed(false));
		const icon = L.divIcon({
			className: "",
			html: '<span class="block size-7 rounded-full border-4 border-white bg-[var(--rs-brand)] shadow-[var(--rs-shadow-2)]"></span>',
			iconSize: [28, 28],
			iconAnchor: [14, 14],
		});
		const marker = L.marker([lat, lng], {
			icon,
			draggable: Boolean(onPick),
			keyboard: false,
		}).addTo(map);
		const circle = L.circle([lat, lng], {
			radius,
			color: brand,
			weight: 2,
			fillColor: brand,
			fillOpacity: 0.12,
		}).addTo(map);
		marker.on("dragend", () => {
			const p = marker.getLatLng();
			pickRef.current?.(p.lat, p.lng);
		});
		map.on("click", (e: L.LeafletMouseEvent) => {
			pickRef.current?.(e.latlng.lat, e.latlng.lng);
		});
		mapRef.current = map;
		markerRef.current = marker;
		circleRef.current = circle;
		return () => {
			map.remove();
			mapRef.current = null;
		};
		// biome-ignore lint/correctness/useExhaustiveDependencies: peta dibuat sekali; props disinkronkan di efek berikutnya
	}, []);

	React.useEffect(() => {
		const map = mapRef.current;
		if (!map) return;
		markerRef.current?.setLatLng([lat, lng]);
		circleRef.current?.setLatLng([lat, lng]).setRadius(radius);
		markerRef.current?.dragging?.[onPick ? "enable" : "disable"]();
		if (!map.getBounds().contains([lat, lng])) map.panTo([lat, lng]);
	}, [lat, lng, radius, onPick]);

	return (
		<div className="relative overflow-hidden rounded-rs-lg border border-[var(--rs-line)]">
			<div
				ref={hostRef}
				role="application"
				aria-label="Peta lokasi kegiatan"
				data-testid="location-map"
				className="isolate z-0 h-64 w-full"
			/>
			{tileFailed && (
				<p
					role="status"
					className="rs-text-meta pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 z-10 rounded-rs-md bg-[var(--rs-glass-bg-thick)] px-3 py-1.5 text-[var(--rs-ink-muted)] shadow-[var(--rs-shadow-1)] backdrop-blur-xl"
				>
					Latar peta belum termuat. Pin koordinat tetap aktif dan bisa digeser.
				</p>
			)}
		</div>
	);
}
