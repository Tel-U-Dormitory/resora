import type { ManagedRegistrationConfiguration } from "@resora/api/modules/activity/activity.contracts";
import { Card, CardContent } from "@/components/ui/card";

const numberFormat = new Intl.NumberFormat("id-ID");

export function RegistrationCapacitySummary({
	capacity,
	registrationCount,
	remainingCapacity,
}: Pick<
	ManagedRegistrationConfiguration,
	"capacity" | "registrationCount" | "remainingCapacity"
>) {
	const full = capacity !== null && remainingCapacity === 0;
	return (
		<Card className="resora-panel">
			<CardContent className="space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2 className="font-semibold text-base text-foreground">
						Kapasitas pendaftaran
					</h2>
					{full && (
						<span className="inline-flex items-center rounded-md bg-warning-tint px-2.5 py-0.5 font-semibold text-warning text-xs">
							Kuota penuh
						</span>
					)}
				</div>
				<dl className="grid gap-3 text-sm sm:grid-cols-3">
					<div className="rounded-xl bg-surface-subtle p-3.5">
						<dt className="text-muted-foreground text-xs">Pendaftar aktif</dt>
						<dd className="mt-1 font-bold text-foreground text-xl tabular-nums">
							{numberFormat.format(registrationCount)}
						</dd>
					</div>
					<div className="rounded-xl bg-surface-subtle p-3.5">
						<dt className="text-muted-foreground text-xs">Kuota ditetapkan</dt>
						<dd className="mt-1 font-bold text-foreground text-xl tabular-nums">
							{capacity === null
								? "Tanpa batas kuota"
								: numberFormat.format(capacity)}
						</dd>
					</div>
					<div className="rounded-xl bg-surface-subtle p-3.5">
						<dt className="text-muted-foreground text-xs">Sisa kuota</dt>
						<dd className="mt-1 font-bold text-foreground text-xl tabular-nums">
							{remainingCapacity === null
								? "Tanpa batas"
								: numberFormat.format(remainingCapacity)}
						</dd>
					</div>
				</dl>
				{capacity !== null && (
					<progress
						aria-label="Penggunaan kuota pendaftaran"
						className="block h-2 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-primary"
						value={registrationCount}
						max={capacity}
					/>
				)}
			</CardContent>
		</Card>
	);
}
