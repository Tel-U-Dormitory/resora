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
		<Card>
			<CardContent className="space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<h2 className="font-semibold text-base">Kapasitas pendaftaran</h2>
					{full && (
						<span className="rounded-full border border-warning/30 bg-warning-tint px-3 py-1 font-medium text-sm text-warning">
							Kuota penuh
						</span>
					)}
				</div>
				<dl className="grid gap-3 text-sm sm:grid-cols-3">
					<div>
						<dt className="text-muted-foreground">Pendaftar aktif</dt>
						<dd className="font-semibold tabular-nums">
							{numberFormat.format(registrationCount)}
						</dd>
					</div>
					<div>
						<dt className="text-muted-foreground">Kuota ditetapkan</dt>
						<dd className="font-semibold tabular-nums">
							{capacity === null
								? "Tanpa batas kuota"
								: numberFormat.format(capacity)}
						</dd>
					</div>
					<div>
						<dt className="text-muted-foreground">Sisa kuota</dt>
						<dd className="font-semibold tabular-nums">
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
