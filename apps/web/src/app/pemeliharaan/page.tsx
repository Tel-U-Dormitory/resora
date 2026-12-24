import { redirect } from "next/navigation";
import { LayarPemeliharaan } from "@/components/layar-pemeliharaan";
import { sedangPemeliharaan } from "@/lib/pemeliharaan";

export const dynamic = "force-dynamic";

export default function Page() {
	if (!sedangPemeliharaan()) redirect("/");
	return <LayarPemeliharaan />;
}
