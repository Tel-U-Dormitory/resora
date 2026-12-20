"use client";

import { RouteGuard } from "@/components/route-guard";
import { AccountAdminPage } from "@/features/accounts/public";

export default function AdminAkunPage() {
	return (
		<RouteGuard title="Administrasi akun">
			<AccountAdminPage />
		</RouteGuard>
	);
}
