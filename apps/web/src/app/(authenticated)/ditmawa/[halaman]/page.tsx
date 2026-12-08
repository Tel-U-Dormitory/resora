import { notFound } from "next/navigation";
import { DITMAWA_PAGES, type DitmawaPage } from "@/config/navigation";
import { DitmawaSectionPage } from "@/features/dashboard/public";

const isDitmawaPage = (value: string): value is DitmawaPage =>
	Object.hasOwn(DITMAWA_PAGES, value);

export default async function DitmawaDetailPage({
	params,
}: {
	params: Promise<{ halaman: string }>;
}) {
	const { halaman } = await params;
	if (!isDitmawaPage(halaman)) notFound();
	return <DitmawaSectionPage page={halaman} />;
}
