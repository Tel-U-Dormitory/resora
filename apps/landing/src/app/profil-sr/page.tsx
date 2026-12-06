import { redirect } from "next/navigation";

export default async function LegacyProfiles({
  searchParams,
}: {
  searchParams: Promise<{ gedung?: string | string[] }>;
}) {
  const { gedung } = await searchParams;
  const query = typeof gedung === "string" ? `?gedung=${encodeURIComponent(gedung)}` : "";
  redirect(`/senior-resident${query}#profil`);
}
