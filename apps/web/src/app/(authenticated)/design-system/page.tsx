import { notFound } from "next/navigation";
import { DesignSystemCatalog } from "./catalog";

/** Living design-system catalog (DS v2). Development only. */
export default function DesignSystemPage() {
	if (process.env.NODE_ENV === "production") notFound();
	return <DesignSystemCatalog />;
}
