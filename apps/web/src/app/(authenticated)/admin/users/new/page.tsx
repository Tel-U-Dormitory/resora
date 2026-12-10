import { AccountCreatePage } from "@/features/identity/public";

export default async function NewAccountPage({
	searchParams,
}: {
	searchParams: Promise<{ role?: string | string[] }>;
}) {
	const { role } = await searchParams;
	return <AccountCreatePage initialRole={role} />;
}
