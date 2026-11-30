import { PublicFormFlow } from "@/features/penilaian/public";

export default async function PublicFormPage({
	params,
}: {
	params: Promise<{ token: string }>;
}) {
	const { token } = await params;
	return <PublicFormFlow token={token} />;
}
