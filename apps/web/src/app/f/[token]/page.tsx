"use client";

import { useParams } from "next/navigation";
import { PublicFormView } from "@/features/penilaian-forms/public";

export default function PublicFormPage() {
	const params = useParams<{ token: string }>();
	const token = typeof params.token === "string" ? params.token : "";
	return <PublicFormView token={token} />;
}
