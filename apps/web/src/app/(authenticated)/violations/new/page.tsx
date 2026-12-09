import { redirect } from "next/navigation";
import { getSrSession } from "@/features/identity/server";
import { ViolationCreateForm } from "@/features/violations/public";

export default async function NewViolationPage() {
	const session = await getSrSession();
	if (!session || (session.actor !== "SR" && !session.isSuperadmin)) {
		redirect("/violations");
	}
	return (
		<ViolationCreateForm
			isSr={session.actor === "SR"}
			srBuildingId={session.buildingId ?? ""}
		/>
	);
}
