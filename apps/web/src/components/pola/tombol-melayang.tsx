"use client";

import * as React from "react";
import { createPortal } from "react-dom";

/** Aksi utama di HP saat panel judul (`panel`, sebuah ref) sudah tergulir keluar layar. */
export function TombolMelayang({
	panel,
	label,
	icon,
	onClick,
}: {
	panel: React.RefObject<HTMLElement | null>;
	label: string;
	icon: React.ReactNode;
	onClick: () => void;
}) {
	const [tampil, setTampil] = React.useState(false);
	React.useEffect(() => {
		if (!panel.current) return;
		const pengamat = new IntersectionObserver(
			([masuk]) =>
				masuk &&
				setTampil(!masuk.isIntersecting && masuk.boundingClientRect.height > 0),
			{ rootMargin: "-72px 0px 0px" },
		);
		pengamat.observe(panel.current);
		return () => pengamat.disconnect();
	}, [panel]);
	return (
		tampil &&
		createPortal(
			<button
				type="button"
				className="k-melayang k-tombol-utama"
				aria-label={label}
				onClick={onClick}
			>
				{icon}
				<span>{label}</span>
			</button>,
			document.body,
		)
	);
}
