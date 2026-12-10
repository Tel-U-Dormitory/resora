import type { Metadata } from "next";
import { IdentityCardView } from "@/features/identity/public";

export const metadata: Metadata = {
	title: "Verifikasi Identitas | RESORA",
	robots: { index: false, follow: false },
};

export default async function IdentityCardPage({
	params,
}: {
	params: Promise<{ token: string }>;
}) {
	const { token } = await params;
	return <IdentityCardView token={token} />;
}
