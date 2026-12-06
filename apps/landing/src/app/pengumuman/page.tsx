import { redirect } from "next/navigation";

export default function LegacyPage() {
  redirect("/berita?kategori=pengumuman");
}
