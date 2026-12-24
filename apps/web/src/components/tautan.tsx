"use client";

import type { Route } from "next";
import Link from "next/link";
import type * as React from "react";
import { perute } from "@/lib/navigasi";

type Props = Omit<React.ComponentProps<typeof Link>, "href"> & { href: string };

/** Link Next.js yang ikut aturan `perute` (penjaga isian, riwayat lembar). */
export default function Tautan({ href, replace, scroll, ...sisa }: Props) {
	return (
		<Link
			{...sisa}
			href={href as Route}
			onNavigate={(event) => {
				event.preventDefault();
				perute[replace ? "replace" : "push"](href, { scroll });
			}}
		/>
	);
}
