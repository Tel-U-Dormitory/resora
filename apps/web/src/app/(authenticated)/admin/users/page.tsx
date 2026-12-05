import { AccountList, DatabaseBackup } from "@/features/identity/public";

export default function AccountListPage() {
	return (
		<div className="resora-administration">
			<AccountList>
				<DatabaseBackup />
			</AccountList>
		</div>
	);
}
